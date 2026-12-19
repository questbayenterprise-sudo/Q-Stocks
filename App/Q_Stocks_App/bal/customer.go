package bal

import (
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
	dal "github.com/qsports/q-stocks-app/dal"
)

type Customer struct {
	ID             int     `json:"id"`
	Name           string  `json:"name"`
	Phone          string  `json:"phone"`
	CurrentBalance float64 `json:"current_balance"`
}

// GetAllCustomers returns active customers
func GetAllCustomers(c *gin.Context) {
	query := `SELECT id, name, COALESCE(phone, ''), current_balance 
	          FROM customers WHERE is_active = true ORDER BY name ASC`

	rows, err := dal.DB.Query(c.Request.Context(), query)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
		return
	}
	defer rows.Close()

	customers := []Customer{}
	for rows.Next() {
		var cust Customer
		rows.Scan(&cust.ID, &cust.Name, &cust.Phone, &cust.CurrentBalance)
		customers = append(customers, cust)
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": customers})
}

// CreateCustomer handles adding new customers
func CreateCustomer(c *gin.Context) {
	var cust Customer
	if err := c.ShouldBindJSON(&cust); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid input"})
		return
	}

	query := `INSERT INTO customers (name, phone, current_balance, is_active) 
	          VALUES ($1, $2, 0, true) RETURNING id`

	var lastID int
	err := dal.DB.QueryRow(c.Request.Context(), query, cust.Name, cust.Phone).Scan(&lastID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Save failed"})
		return
	}
	cust.ID = lastID
	c.JSON(http.StatusOK, gin.H{"success": true, "data": cust})
}

func GetCustomerLedger(c *gin.Context) {
	var req struct {
		CustomerID string `json:"customer_id"`
		Page       int    `json:"page"`
		Limit      int    `json:"limit"`
	}

	// 1. Better Binding: Try JSON, then Query, then Param
	if err := c.ShouldBindJSON(&req); err != nil {
		req.CustomerID = c.Query("customer_id")
	}

	if req.Page <= 0 {
		req.Page = 1
	}
	if req.Limit <= 0 {
		req.Limit = 10
	}
	offset := (req.Page - 1) * req.Limit

	// 2. Get Total Count
	var totalCount int
	countQuery := `SELECT COUNT(*) FROM customer_ledger WHERE customer_id = $1`
	_ = dal.DB.QueryRow(c.Request.Context(), countQuery, req.CustomerID).Scan(&totalCount)

	// 3. Fetch Data
	query := `
		SELECT 
			transaction_date, 
			COALESCE(weight, 0), 
			COALESCE(rate, 0), 
			COALESCE(debit_amount, 0), 
			COALESCE(credit_amount, 0), 
			COALESCE(running_balance, 0),
			COALESCE(remarks, '')
		FROM customer_ledger 
		WHERE customer_id = $1 
		ORDER BY transaction_date DESC
		LIMIT $2 OFFSET $3`

	rows, err := dal.DB.Query(c.Request.Context(), query, req.CustomerID, req.Limit, offset)
	if err != nil {
		c.JSON(500, gin.H{"success": false, "message": "Ledger fetch failed"})
		return
	}
	defer rows.Close()

	ledger := []interface{}{}
	for rows.Next() {
		var date interface{}
		var remarks string
		var w, r, d, c, bal float64

		// CRITICAL: Check the Scan error
		err := rows.Scan(&date, &w, &r, &d, &c, &bal, &remarks)
		if err != nil {
			fmt.Printf("❌ Scan Error for customer %s: %v\n", req.CustomerID, err)
			continue
		}

		ledger = append(ledger, gin.H{
			"transaction_date": date,
			"weight":           w,
			"rate":             r,
			"debit_amount":     d,
			"credit_amount":    c,
			"running_balance":  bal,
			"remarks":          remarks,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    ledger,
		"pagination": gin.H{
			"total_records": totalCount,
			"current_page":  req.Page,
			"total_pages":   (totalCount + req.Limit - 1) / req.Limit,
		},
	})
}

// UpdateCustomer handles updating name and phone
func UpdateCustomer(c *gin.Context) {
	var cust Customer
	if err := c.ShouldBindJSON(&cust); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid input"})
		return
	}

	query := `UPDATE customers SET name = $1, phone = $2 WHERE id = $3`
	_, err := dal.DB.Exec(c.Request.Context(), query, cust.Name, cust.Phone, cust.ID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Update failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "Customer updated successfully"})
}

// DeleteCustomer performs a "Soft Delete" (deactivates the user)
// This is safer than hard delete to keep ledger history intact.
func DeleteCustomer(c *gin.Context) {
	id := c.Param("id") // Or from JSON body

	if id == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ID required"})
		return
	}

	query := `UPDATE customers SET is_active = false WHERE id = $1`
	_, err := dal.DB.Exec(c.Request.Context(), query, id)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Deletion failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "Customer deactivated"})
}
