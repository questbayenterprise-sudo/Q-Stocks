package bal

import (
	"net/http"

	"github.com/gin-gonic/gin"
	dal "github.com/qsports/q-stocks-app/dal"
)

// ============================================================
// 1. INCOME / PAYMENT LOGIC
// ============================================================

// GetIncomeHistory - Fetches all customer payments
func GetIncomeHistory(c *gin.Context) {
	query := `
		SELECT l.id, c.name, l.credit_amount, l.transaction_date, COALESCE(l.remarks, '')
		FROM customer_ledger l
		JOIN customers c ON l.customer_id = c.id
		WHERE l.credit_amount > 0
		ORDER BY l.transaction_date DESC`

	rows, err := dal.DB.Query(c.Request.Context(), query)
	if err != nil {
		c.JSON(500, gin.H{"success": false, "message": err.Error()})
		return
	}
	defer rows.Close()

	results := []gin.H{}
	for rows.Next() {
		var id int
		var name, date, rem string
		var amt float64
		rows.Scan(&id, &name, &amt, &date, &rem)
		results = append(results, gin.H{
			"id":               id,
			"customer_name":    name,
			"amount":           amt,
			"transaction_date": date,
			"remarks":          rem,
		})
	}
	c.JSON(200, gin.H{"success": true, "data": results})
}

// ============================================================
// 2. STOCK MANAGEMENT LOGIC
// ============================================================

func GetStocks(c *gin.Context) {
	// Joining stocks with products and shops to show the full status
	query := `
		SELECT s.id, p.name, sh.name as shop_name, p.uom, s.current_qty, s.min_stock_lvl, s.product_id, s.shop_id
		FROM stocks s
		JOIN products p ON s.product_id = p.id
		JOIN shops sh ON s.shop_id = sh.id
		ORDER BY sh.name ASC, p.name ASC`

	rows, _ := dal.DB.Query(c.Request.Context(), query)
	defer rows.Close()

	results := []gin.H{}
	for rows.Next() {
		var id, pid, sid int
		var pName, sName, uom string
		var qty, min float64
		rows.Scan(&id, &pName, &sName, &uom, &qty, &min, &pid, &sid)
		results = append(results, gin.H{
			"id":            id,
			"product_name":  pName,
			"shop_name":     sName,
			"uom":           uom,
			"current_qty":   qty,
			"min_stock_lvl": min,
			"product_id":    pid,
			"shop_id":       sid,
		})
	}
	c.JSON(200, gin.H{"success": true, "data": results})
}

func UpdateStock(c *gin.Context) {
	var req struct {
		ShopID    int     `json:"shop_id"`
		ProductID int     `json:"product_id"`
		Quantity  float64 `json:"quantity"`
		MinLevel  float64 `json:"min_level"`
	}
	c.ShouldBindJSON(&req)

	query := `
		INSERT INTO stocks (shop_id, product_id, current_qty, min_stock_lvl, updated_at)
		VALUES ($1, $2, $3, $4, NOW())
		ON CONFLICT (shop_id, product_id) 
		DO UPDATE SET current_qty = EXCLUDED.current_qty, min_stock_lvl = EXCLUDED.min_stock_lvl, updated_at = NOW()`

	_, err := dal.DB.Exec(c.Request.Context(), query, req.ShopID, req.ProductID, req.Quantity, req.MinLevel)
	if err != nil {
		c.JSON(500, gin.H{"success": false, "message": err.Error()})
		return
	}
	c.JSON(200, gin.H{"success": true})
}
func GetPendingPayments(c *gin.Context) {
	query := `SELECT id, name, COALESCE(phone, '') as phone, current_balance 
	          FROM customers WHERE current_balance > 0 AND is_active = true 
	          ORDER BY current_balance DESC`

	rows, err := dal.DB.Query(c.Request.Context(), query)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
		return
	}
	defer rows.Close()

	results := []interface{}{}
	for rows.Next() {
		var id int
		var name, phone string
		var balance float64
		rows.Scan(&id, &name, &phone, &balance)
		results = append(results, gin.H{
			"id":              id,
			"name":            name,
			"phone":           phone,
			"current_balance": balance,
		})
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": results})
}

// SaveIncome - Records a payment and updates balance (Transaction based)
func SaveIncome(c *gin.Context) {
	var req struct {
		CustomerID int     `json:"customer_id"`
		ShopID     int     `json:"shop_id"`
		Amount     float64 `json:"amount"`
		Remarks    string  `json:"remarks"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid input"})
		return
	}

	ctx := c.Request.Context()
	tx, err := dal.DB.Begin(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "DB Transaction Error"})
		return
	}
	defer tx.Rollback(ctx)

	// 1. Deduct from customer balance
	_, err = tx.Exec(ctx, `UPDATE customers SET current_balance = current_balance - $1 WHERE id = $2`, req.Amount, req.CustomerID)
	if err != nil {
		c.JSON(500, gin.H{"success": false, "message": "Failed to update balance"})
		return
	}

	// 2. Get the new balance for the ledger snapshot
	var newBalance float64
	tx.QueryRow(ctx, `SELECT current_balance FROM customers WHERE id = $1`, req.CustomerID).Scan(&newBalance)

	// 3. Insert Ledger Entry (Notebook View)
	ledgerQuery := `INSERT INTO customer_ledger (customer_id, shop_id, debit_amount, credit_amount, running_balance, remarks, transaction_date) 
	                VALUES ($1, $2, 0, $3, $4, $5, NOW())`
	_, err = tx.Exec(ctx, ledgerQuery, req.CustomerID, req.ShopID, req.Amount, newBalance, req.Remarks)
	if err != nil {
		c.JSON(500, gin.H{"success": false, "message": "Failed to save ledger entry"})
		return
	}

	tx.Commit(ctx)
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "Payment recorded successfully"})
}
func DeleteStock(c *gin.Context) {
	var req struct {
		ShopID    int `json:"shop_id"`
		ProductID int `json:"product_id"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(400, gin.H{"error": "Invalid data"})
		return
	}

	// SQL logic to delete the stock record
	query := `DELETE FROM stocks WHERE shop_id = $1 AND product_id = $2`
	_, err := dal.DB.Exec(c.Request.Context(), query, req.ShopID, req.ProductID)

	if err != nil {
		c.JSON(500, gin.H{"success": false, "message": "Failed to remove stock record"})
		return
	}

	c.JSON(200, gin.H{"success": true})
}