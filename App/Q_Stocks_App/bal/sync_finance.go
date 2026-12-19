package bal

import (
	"time"

	"github.com/gin-gonic/gin"
	dal "github.com/qsports/q-stocks-app/dal"
)

// bal/sync_finance.go

type SyncFinance struct {
	UUID        string    `json:"id"`
	ShopID      int       `json:"shop_id"`
	Amount      float64   `json:"amount"`
	Category    string    `json:"category"`
	Description string    `json:"description"`
	Date        time.Time `json:"created_at"`
}

func BulkSyncExpenses(c *gin.Context) {
	var req struct {
		Expenses []SyncFinance `json:"expenses"`
	}
	c.ShouldBindJSON(&req)

	tx, _ := dal.DB.Begin(c.Request.Context())
	defer tx.Rollback(c.Request.Context())

	for _, exp := range req.Expenses {
		query := `
			INSERT INTO expenses (uuid, shop_id, category, amount, description, created_at)
			VALUES ($1, $2, $3, $4, $5, $6)
			ON CONFLICT (uuid) DO NOTHING` // Expenses usually don't change once saved

		tx.Exec(c.Request.Context(), query, exp.UUID, exp.ShopID, exp.Category, exp.Amount, exp.Description, exp.Date)
	}

	tx.Commit(c.Request.Context())
	c.JSON(200, gin.H{"success": true})
}
