package bal

import (
	"fmt"
	"time"

	"github.com/gin-gonic/gin"
	dal "github.com/qsports/q-stocks-app/dal"
)

type SyncOrder struct {
	UUID        string          `json:"id"` // Flutter generated UUID
	OrderRef    string          `json:"order_ref"`
	CustomerID  int             `json:"customer_id"`
	ShopID      int             `json:"shop_id"`
	TotalAmount float64         `json:"total_amount"`
	PaidAmount  float64         `json:"paid_amount"`
	Status      string          `json:"status"`
	CreatedAt   time.Time       `json:"created_at"`
	Items       []SyncOrderItem `json:"items"`
}

type SyncOrderItem struct {
	ProductID int     `json:"product_id"`
	Quantity  float64 `json:"quantity"`
	Price     float64 `json:"price"`
	Total     float64 `json:"total"`
}

func BulkSyncSales(c *gin.Context) {
	var req struct {
		Sales []SyncOrder `json:"sales"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(400, gin.H{"success": false, "message": "Invalid data format"})
		return
	}

	ctx := c.Request.Context()
	tx, err := dal.DB.Begin(ctx)
	if err != nil {
		c.JSON(500, gin.H{"success": false, "message": "Transaction failed"})
		return
	}
	defer tx.Rollback(ctx)

	for _, sale := range req.Sales {
		// 1. Upsert the Order (Insert if UUID is new, do nothing if exists)
		var orderID int
		orderQuery := `
			INSERT INTO orders (uuid, order_ref, customer_id, shop_id, total_amount, paid_amount, status, created_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
			ON CONFLICT (uuid) DO UPDATE SET status = EXCLUDED.status
			RETURNING id`

		err := tx.QueryRow(ctx, orderQuery,
			sale.UUID, sale.OrderRef, sale.CustomerID, sale.ShopID,
			sale.TotalAmount, sale.PaidAmount, sale.Status, sale.CreatedAt,
		).Scan(&orderID)

		if err != nil {
			// If record already exists and we chose DO NOTHING, we need to fetch the ID
			tx.QueryRow(ctx, "SELECT id FROM orders WHERE uuid = $1", sale.UUID).Scan(&orderID)
		}

		// 2. Clear old items (to handle updates) and re-insert
		tx.Exec(ctx, "DELETE FROM order_items WHERE order_id = $1", orderID)

		for _, item := range sale.Items {
			itemQuery := `
				INSERT INTO order_items (order_id, product_id, quantity, price, total)
				VALUES ($1, $2, $3, $4, $5)`
			tx.Exec(ctx, itemQuery, orderID, item.ProductID, item.Quantity, item.Price, item.Total)
		}

		// 3. Update Ledger (Using your existing Ledger logic here)
		// ... (Call your existing function to update customer balance)
	}

	if err := tx.Commit(ctx); err != nil {
		c.JSON(500, gin.H{"success": false, "message": "Commit failed"})
		return
	}

	c.JSON(200, gin.H{"success": true, "message": fmt.Sprintf("Synced %d sales", len(req.Sales))})
}
