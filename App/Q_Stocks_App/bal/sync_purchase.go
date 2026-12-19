package bal // bal/sync_purchase.go
import (
	"time"

	"github.com/gin-gonic/gin"
	dal "github.com/qsports/q-stocks-app/dal"
)

type SyncPurchase struct {
	UUID       string             `json:"id"`
	SupplierID int                `json:"supplier_id"`
	Total      float64            `json:"total_amount"`
	Date       time.Time          `json:"created_at"`
	Items      []SyncPurchaseItem `json:"items"`
}

type SyncPurchaseItem struct {
	ProductID int     `json:"product_id"`
	Qty       float64 `json:"quantity"`
	Price     float64 `json:"price"`
}

func BulkSyncPurchases(c *gin.Context) {
	var req struct {
		Purchases []SyncPurchase `json:"purchases"`
	}
	c.ShouldBindJSON(&req)

	tx, _ := dal.DB.Begin(c.Request.Context())
	defer tx.Rollback(c.Request.Context())

	for _, p := range req.Purchases {
		var pID int
		// 1. Upsert Purchase
		err := tx.QueryRow(c.Request.Context(),
			"INSERT INTO purchases (uuid, supplier_id, total_amount, created_at) VALUES ($1, $2, $3, $4) ON CONFLICT (uuid) DO UPDATE SET total_amount = EXCLUDED.total_amount RETURNING id",
			p.UUID, p.SupplierID, p.Total, p.Date).Scan(&pID)

		if err != nil {
			tx.QueryRow(c.Request.Context(), "SELECT id FROM purchases WHERE uuid = $1", p.UUID).Scan(&pID)
		}

		// 2. Sync Items (Delete and Re-insert)
		tx.Exec(c.Request.Context(), "DELETE FROM purchase_items WHERE purchase_id = $1", pID)
		for _, item := range p.Items {
			tx.Exec(c.Request.Context(),
				"INSERT INTO purchase_items (purchase_id, product_id, quantity, price) VALUES ($1, $2, $3, $4)",
				pID, item.ProductID, item.Qty, item.Price)
		}
	}
	tx.Commit(c.Request.Context())
	c.JSON(200, gin.H{"success": true})
}
