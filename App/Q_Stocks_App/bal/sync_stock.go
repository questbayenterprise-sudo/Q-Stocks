package bal

import (
	"github.com/gin-gonic/gin"
	dal "github.com/qsports/q-stocks-app/dal"
)

// bal/sync_stock.go

type SyncStockUpdate struct {
	ProductID  int     `json:"product_id"`
	CurrentQty float64 `json:"current_qty"`
}

func BulkSyncStock(c *gin.Context) {
	var req struct {
		Stocks []SyncStockUpdate `json:"stocks"`
	}
	c.ShouldBindJSON(&req)

	tx, _ := dal.DB.Begin(c.Request.Context())
	defer tx.Rollback(c.Request.Context())

	for _, s := range req.Stocks {
		// Force the server stock to match the mobile device stock
		tx.Exec(c.Request.Context(),
			"UPDATE stocks SET current_qty = $1, updated_at = NOW() WHERE product_id = $2",
			s.CurrentQty, s.ProductID)

		// Optional: Log this as a 'Sync Adjustment' in stock_log
	}

	tx.Commit(c.Request.Context())
	c.JSON(200, gin.H{"success": true})
}
