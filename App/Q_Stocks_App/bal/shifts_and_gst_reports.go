package bal

import (
	"net/http"

	"github.com/gin-gonic/gin"
	dal "github.com/qsports/q-stocks-app/dal"
)

// OpenShift starts a cashier register shift
func OpenShift(c *gin.Context) {
	ctx := c.Request.Context()
	var req struct {
		ShopID      int     `json:"shop_id" binding:"required"`
		UserID      int     `json:"user_id" binding:"required"`
		OpeningCash float64 `json:"opening_cash"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid input"})
		return
	}

	var existingID int
	if err := dal.DB.QueryRow(ctx, `SELECT id FROM cashier_shifts WHERE shop_id=$1 AND user_id=$2 AND status='OPEN' LIMIT 1`, req.ShopID, req.UserID).Scan(&existingID); err == nil {
		c.JSON(http.StatusOK, gin.H{"success": true, "shift_id": existingID, "message": "Shift already open"})
		return
	}

	var shiftID int
	err := dal.DB.QueryRow(ctx, `
		INSERT INTO cashier_shifts (shop_id, user_id, opening_cash, status)
		VALUES ($1,$2,$3,'OPEN') RETURNING id`, req.ShopID, req.UserID, req.OpeningCash).Scan(&shiftID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "shift_id": shiftID})
}

func GetActiveShift(c *gin.Context) {
	ctx := c.Request.Context()
	shopID := AnyToInt(c.Query("shop_id"))
	userID := AnyToInt(c.Query("user_id"))

	var id int
	var openCash float64
	var openedAt string
	err := dal.DB.QueryRow(ctx, `
		SELECT id, opening_cash, TO_CHAR(opened_at, 'YYYY-MM-DD HH24:MI')
		FROM cashier_shifts
		WHERE shop_id=$1 AND user_id=$2 AND status='OPEN' LIMIT 1`, shopID, userID).Scan(&id, &openCash, &openedAt)
	if err != nil {
		c.JSON(http.StatusOK, gin.H{"success": true, "data": nil})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": gin.H{"id": id, "opening_cash": openCash, "opened_at": openedAt}})
}

// CloseShift reconciles Z-Report totals (Cash, UPI, Card, Credit)
func CloseShift(c *gin.Context) {
	ctx := c.Request.Context()
	var req struct {
		ShiftID      int     `json:"shift_id" binding:"required"`
		ActualCash   float64 `json:"actual_cash"`
		ClosingNotes string  `json:"closing_notes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid input"})
		return
	}

	var openCash, cashSales, upiSales, cardSales, creditSales float64
	_ = dal.DB.QueryRow(ctx, `SELECT opening_cash FROM cashier_shifts WHERE id=$1`, req.ShiftID).Scan(&openCash)

	// Aggregate split payments for orders billed under this shift
	_ = dal.DB.QueryRow(ctx, `
		SELECT
			COALESCE(SUM(op.amount) FILTER (WHERE LOWER(pm.name) LIKE '%cash%'), 0),
			COALESCE(SUM(op.amount) FILTER (WHERE LOWER(pm.name) LIKE '%upi%' OR LOWER(pm.name) LIKE '%pay%'), 0),
			COALESCE(SUM(op.amount) FILTER (WHERE LOWER(pm.name) LIKE '%card%'), 0)
		FROM orders o
		JOIN order_payments op ON op.order_id = o.id
		JOIN payment_modes pm ON pm.id = op.paymode_id
		WHERE o.shift_id = $1 AND o.status != 'CANCELLED'`, req.ShiftID).Scan(&cashSales, &upiSales, &cardSales)

	_ = dal.DB.QueryRow(ctx, `
		SELECT COALESCE(SUM(balance_due), 0) FROM orders WHERE shift_id=$1 AND status != 'CANCELLED'`, req.ShiftID).Scan(&creditSales)

	expectedCash := openCash + cashSales
	variance := req.ActualCash - expectedCash

	_, err := dal.DB.Exec(ctx, `
		UPDATE cashier_shifts
		SET closed_at=NOW(), expected_cash=$1, actual_cash=$2, cash_variance=$3,
		    total_upi=$4, total_card=$5, total_credit=$6, closing_notes=$7, status='CLOSED'
		WHERE id=$8`, expectedCash, req.ActualCash, variance, upiSales, cardSales, creditSales, req.ClosingNotes, req.ShiftID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"z_report": gin.H{
			"opening_cash":  openCash,
			"cash_sales":    cashSales,
			"expected_cash": expectedCash,
			"actual_cash":   req.ActualCash,
			"variance":      variance,
			"total_upi":     upiSales,
			"total_card":    cardSales,
			"total_credit":  creditSales,
		},
	})
}

// GetGstr1Report returns GSTR-1 ready JSON (B2B, B2C, Table 12 HSN/SAC B2B/B2C split, Table 13 Doc Summary)
func GetGstr1Report(c *gin.Context) {
	ctx := c.Request.Context()
	fromDate := c.Query("from_date")
	toDate := c.Query("to_date")
	shopID := AnyToInt(c.Query("shop_id"))

	// 1. Table 12: HSN/SAC Summary split by B2B and B2C
	hsnQ := `
		SELECT
			o.supply_type,
			COALESCE(NULLIF(oi.hsn_code, ''), oi.sac_code, 'NA') as hsn_sac,
			oi.item_type,
			oi.gst_rate,
			SUM(oi.weight) as total_qty,
			SUM(oi.taxable_value) as taxable_val,
			SUM(oi.cgst_amount) as cgst,
			SUM(oi.sgst_amount) as sgst,
			SUM(oi.igst_amount) as igst,
			SUM(oi.line_total) as total_val
		FROM order_items oi
		JOIN orders o ON o.id = oi.order_id
		WHERE o.status != 'CANCELLED'
		  AND ($1 = 0 OR o.shop_id = $1)
		  AND ($2 = '' OR DATE(o.created_at) >= $2::date)
		  AND ($3 = '' OR DATE(o.created_at) <= $3::date)
		GROUP BY o.supply_type, hsn_sac, oi.item_type, oi.gst_rate
		ORDER BY o.supply_type, hsn_sac`

	rows, err := dal.DB.Query(ctx, hsnQ, shopID, fromDate, toDate)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
		return
	}
	defer rows.Close()

	table12 := []gin.H{}
	for rows.Next() {
		var sup, hsn, itype string
		var rate, qty, taxVal, cgst, sgst, igst, tot float64
		if err := rows.Scan(&sup, &hsn, &itype, &rate, &qty, &taxVal, &cgst, &sgst, &igst, &tot); err == nil {
			table12 = append(table12, gin.H{
				"supply_type": sup, "hsn_sac": hsn, "item_type": itype, "gst_rate": rate,
				"total_qty": qty, "taxable_value": taxVal, "cgst": cgst, "sgst": sgst, "igst": igst, "total_value": tot,
			})
		}
	}

	// 2. Table 13: Documents Issued & Cancelled
	var minInv, maxInv string
	var totalIssued, totalCancelled int
	_ = dal.DB.QueryRow(ctx, `
		SELECT
			COALESCE(MIN(invoice_no), ''),
			COALESCE(MAX(invoice_no), ''),
			COUNT(*)::int,
			COUNT(*) FILTER (WHERE status = 'CANCELLED')::int
		FROM orders
		WHERE ($1 = 0 OR shop_id = $1)
		  AND ($2 = '' OR DATE(created_at) >= $2::date)
		  AND ($3 = '' OR DATE(created_at) <= $3::date)`, shopID, fromDate, toDate).
		Scan(&minInv, &maxInv, &totalIssued, &totalCancelled)

	c.JSON(http.StatusOK, gin.H{
		"success":  true,
		"table_12": table12,
		"table_13": gin.H{
			"sr_no_from":     minInv,
			"sr_no_to":       maxInv,
			"total_issued":   totalIssued,
			"cancelled":      totalCancelled,
			"net_issued_doc": totalIssued - totalCancelled,
		},
	})
}

// GetGstr3bSummary compares Output GST vs Purchase Input Tax Credit (ITC)
func GetGstr3bSummary(c *gin.Context) {
	ctx := c.Request.Context()
	fromDate := c.Query("from_date")
	toDate := c.Query("to_date")
	shopID := AnyToInt(c.Query("shop_id"))

	var outTaxable, outCgst, outSgst, outIgst float64
	_ = dal.DB.QueryRow(ctx, `
		SELECT COALESCE(SUM(sub_total),0), COALESCE(SUM(cgst_amount),0), COALESCE(SUM(sgst_amount),0), COALESCE(SUM(igst_amount),0)
		FROM orders
		WHERE status != 'CANCELLED'
		  AND ($1 = 0 OR shop_id = $1)
		  AND ($2 = '' OR DATE(created_at) >= $2::date)
		  AND ($3 = '' OR DATE(created_at) <= $3::date)`, shopID, fromDate, toDate).
		Scan(&outTaxable, &outCgst, &outSgst, &outIgst)

	var inCgst, inSgst, inIgst float64
	_ = dal.DB.QueryRow(ctx, `
		SELECT COALESCE(SUM(cgst_amount),0), COALESCE(SUM(sgst_amount),0), COALESCE(SUM(igst_amount),0)
		FROM purchases
		WHERE is_itc_eligible = true
		  AND ($1 = 0 OR shop_id = $1)
		  AND ($2 = '' OR supplier_invoice_date >= $2::date)
		  AND ($3 = '' OR supplier_invoice_date <= $3::date)`, shopID, fromDate, toDate).
		Scan(&inCgst, &inSgst, &inIgst)

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"output_tax": gin.H{
			"taxable_value": outTaxable, "cgst": outCgst, "sgst": outSgst, "igst": outIgst,
		},
		"input_tax_credit": gin.H{
			"cgst": inCgst, "sgst": inSgst, "igst": inIgst,
		},
		"net_payable": gin.H{
			"cgst": outCgst - inCgst, "sgst": outSgst - inSgst, "igst": outIgst - inIgst,
		},
	})
}