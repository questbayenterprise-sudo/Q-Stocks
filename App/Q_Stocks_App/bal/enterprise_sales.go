package bal

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	dal "github.com/qsports/q-stocks-app/dal"
)

// getFinancialYear returns Indian FY string e.g., "26-27" (Rule 46 compact format <= 16 chars)
func getFinancialYear(t time.Time) string {
	y := t.Year() % 100
	if t.Month() >= time.April {
		return fmt.Sprintf("%02d-%02d", y, y+1)
	}
	return fmt.Sprintf("%02d-%02d", y-1, y)
}

// generateNextInvoiceNo atomically increments invoice_sequences inside tx (strictly <= 16 chars)
// generateNextInvoiceNo atomically increments invoice_sequences and guarantees uniqueness in orders
func generateNextInvoiceNo(ctx context.Context, tx pgx.Tx, shopID int, docType string, prefix string) (string, string, error) {
	fy := getFinancialYear(time.Now())
	if prefix == "" {
		prefix = "QS"
	}
	if len(prefix) > 4 {
		prefix = prefix[:4]
	}

	for {
		var nextSeq int
		seqQuery := `
			INSERT INTO invoice_sequences (shop_id, financial_year, doc_type, last_number)
			VALUES ($1, $2, $3, 1)
			ON CONFLICT (shop_id, financial_year, doc_type)
			DO UPDATE SET last_number = invoice_sequences.last_number + 1
			RETURNING last_number`

		if err := tx.QueryRow(ctx, seqQuery, shopID, fy, docType).Scan(&nextSeq); err != nil {
			return "", fy, err
		}

		// Example: QS/26-27/0001 -> 13 chars (GST Rule 46 compliant <= 16 chars)
		invoiceNo := fmt.Sprintf("%s/%s/%04d", prefix, fy, nextSeq)
		if len(invoiceNo) > 16 {
			invoiceNo = invoiceNo[:16]
		}

		// Verify uniqueness in orders table to prevent collision across branches or sequence resets
		var exists bool
		err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM orders WHERE order_ref = $1 OR invoice_no = $1)`, invoiceNo).Scan(&exists)
		if err != nil {
			return "", fy, err
		}
		if !exists {
			return invoiceNo, fy, nil
		}
		// If already exists, loop continues and increments sequence until a unique number is found!
	}
}

type EnterpriseSaleItem struct {
	ProductID       interface{} `json:"product_id"`
	Name            string      `json:"name"`
	ItemType        string      `json:"item_type"`
	HsnSacCode      string      `json:"hsn_sac_code"`
	Uom             string      `json:"uom"`
	Qty             float64     `json:"qty"`
	Rate            float64     `json:"rate"`
	IsTaxInclusive  bool        `json:"is_tax_inclusive"`
	DiscountPercent float64     `json:"discount_percent"`
	DiscountAmount  float64     `json:"discount_amount"`
	TaxableValue    float64     `json:"taxable_value"`
	GstRate         float64     `json:"gst_rate"`
	CgstRate        float64     `json:"cgst_rate"`
	CgstAmount      float64     `json:"cgst_amount"`
	SgstRate        float64     `json:"sgst_rate"`
	SgstAmount      float64     `json:"sgst_amount"`
	IgstRate        float64     `json:"igst_rate"`
	IgstAmount      float64     `json:"igst_amount"`
	LineTotal       float64     `json:"line_total"`
	SerialID        *int        `json:"serial_id"`
	SerialNo        string      `json:"serial_no"`
	WarrantyMonths  int         `json:"warranty_months"`
}

type EnterprisePayment struct {
	Mode        string  `json:"mode"`
	PaymodeID   int     `json:"paymode_id"`
	Amount      float64 `json:"amount"`
	ReferenceNo string  `json:"reference_no"`
}

type EnterpriseExchange struct {
	ItemDescription string  `json:"item_description"`
	SerialOrImei    string  `json:"serial_or_imei"`
	AssessedValue   float64 `json:"assessed_value"`
}

type EnterpriseFinance struct {
	FinancerName string  `json:"financer_name"`
	DoNumber     string  `json:"do_number"`
	DownPayment  float64 `json:"down_payment"`
	LoanAmount   float64 `json:"loan_amount"`
	TenureMonths int     `json:"tenure_months"`
}

type EnterpriseSaleRequest struct {
	ShopID            interface{}          `json:"shop_id" binding:"required"`
	CustomerID        interface{}          `json:"customer_id"`
	UserID            interface{}          `json:"user_id"`
	SalespersonID     interface{}          `json:"salesperson_id"`
	ApprovedBy        interface{}          `json:"approved_by"`
	InvoiceType       string               `json:"invoice_type"`
	SupplyType        string               `json:"supply_type"`
	PlaceOfSupplyCode string               `json:"place_of_supply_code"`
	IsInterstate      bool                 `json:"is_interstate"`
	SubTotal          float64              `json:"sub_total"`
	DiscountAmount    float64              `json:"discount_amount"`
	CgstAmount        float64              `json:"cgst_amount"`
	SgstAmount        float64              `json:"sgst_amount"`
	IgstAmount        float64              `json:"igst_amount"`
	RoundOff          float64              `json:"round_off"`
	TotalAmount       float64              `json:"total_amount"`
	ExchangeCreditAmt float64              `json:"exchange_credit_amt"`
	FinanceAmount     float64              `json:"finance_amount"`
	PaidAmount        float64              `json:"paid_amount"`
	BalanceDue        float64              `json:"balance_due"`
	SourceJobCardID   *int                 `json:"source_job_card_id"`
	SourceQuotationID *int                 `json:"source_quotation_id"`
	Items             []EnterpriseSaleItem `json:"items"`
	Payments          []EnterprisePayment  `json:"payments"`
	ExchangeItem      *EnterpriseExchange  `json:"exchange_item"`
	FinanceDetails    *EnterpriseFinance   `json:"finance_details"`
}

func CreateEnterpriseSale(c *gin.Context) {
	ctx := c.Request.Context()
	var req EnterpriseSaleRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid payload: " + err.Error()})
		return
	}

	shopID := AnyToInt(req.ShopID)
	customerID := AnyToInt(req.CustomerID)
	userID := AnyToInt(req.UserID)
	salespersonID := AnyToInt(req.SalespersonID)
	approvedBy := AnyToInt(req.ApprovedBy)

	if shopID == 0 || len(req.Items) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Shop and items are required"})
		return
	}
	if req.InvoiceType == "" {
		req.InvoiceType = "TAX_INVOICE"
	}
	if req.SupplyType == "" {
		req.SupplyType = "B2C"
	}
	if req.PlaceOfSupplyCode == "" {
		req.PlaceOfSupplyCode = "33"
	}

	// Fetch shop prefix & active billing settings
	var shopPrefix string
	_ = dal.DB.QueryRow(ctx, `SELECT COALESCE(invoice_prefix, 'QS') FROM shops WHERE id = $1`, shopID).Scan(&shopPrefix)

	var allowNegativeStock, autoInstallJob bool
	_ = dal.DB.QueryRow(ctx, `
		SELECT COALESCE(allow_negative_stock, false), COALESCE(auto_create_install_job, true)
		FROM tbl_billing_settings
		WHERE shop_id = $1 OR shop_id IS NULL
		ORDER BY shop_id NULLS LAST LIMIT 1`, shopID).Scan(&allowNegativeStock, &autoInstallJob)

	tx, err := dal.DB.Begin(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "DB transaction error"})
		return
	}
	defer tx.Rollback(ctx)

	// 1. Generate Sequential GST Invoice No
	invoiceNo, fy, err := generateNextInvoiceNo(ctx, tx, shopID, req.InvoiceType, shopPrefix)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to generate invoice number"})
		return
	}

	// Find active shift if open
	var activeShiftID *int
	var shiftID int
	if err := tx.QueryRow(ctx, `SELECT id FROM cashier_shifts WHERE shop_id=$1 AND user_id=$2 AND status='OPEN' LIMIT 1`, shopID, userID).Scan(&shiftID); err == nil {
		activeShiftID = &shiftID
	}

	var custPtr, userPtr, spPtr, appPtr *int
	if customerID > 0 {
		custPtr = &customerID
	}
	if userID > 0 {
		userPtr = &userID
	}
	if salespersonID > 0 {
		spPtr = &salespersonID
	}
	if approvedBy > 0 {
		appPtr = &approvedBy
	}

	// 2. Insert Master Order
	var orderID int
	orderQ := `
		INSERT INTO orders (
			order_ref, invoice_no, financial_year, shop_id, customer_id, user_id, salesperson_id, approved_by, shift_id,
			invoice_type, supply_type, place_of_supply_code, is_interstate,
			sub_total, discount_amount, cgst_amount, sgst_amount, igst_amount, round_off,
			total_amount, exchange_credit_amt, finance_amount, paid_amount, balance_due,
			source_job_card_id, source_quotation_id, status, created_at
		) VALUES (
			$1,$1,$2,$3,$4,$5,$6,$7,$8,
			$9,$10,$11,$12,
			$13,$14,$15,$16,$17,$18,
			$19,$20,$21,$22,$23,
			$24,$25,'COMPLETED',NOW()
		) RETURNING id`

	err = tx.QueryRow(ctx, orderQ,
		invoiceNo, fy, shopID, custPtr, userPtr, spPtr, appPtr, activeShiftID,
		req.InvoiceType, req.SupplyType, req.PlaceOfSupplyCode, req.IsInterstate,
		req.SubTotal, req.DiscountAmount, req.CgstAmount, req.SgstAmount, req.IgstAmount, req.RoundOff,
		req.TotalAmount, req.ExchangeCreditAmt, req.FinanceAmount, req.PaidAmount, req.BalanceDue,
		req.SourceJobCardID, req.SourceQuotationID,
	).Scan(&orderID)
	if err != nil {
		log.Printf("[SALE] Order insert error: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to save invoice"})
		return
	}

	// 3. Process Items (Goods HSN + Services SAC + Stock Deduction + Serials + AMC + Auto-Install)
	totalCommission := 0.0
	for _, item := range req.Items {
		pID := AnyToInt(item.ProductID)
		if pID == 0 || item.Qty <= 0 {
			continue
		}
		if item.ItemType == "" {
			item.ItemType = "GOODS"
		}
		hsnCode, sacCode := "", ""
		if item.ItemType == "GOODS" {
			hsnCode = item.HsnSacCode
		} else {
			sacCode = item.HsnSacCode
		}

		itemQ := `
			INSERT INTO order_items (
				order_id, product_id, item_type, hsn_code, sac_code, uom,
				weight, rate, sub_total, is_tax_inclusive, discount_percent, discount_amount,
				taxable_value, gst_rate, cgst_rate, cgst_amount, sgst_rate, sgst_amount,
				igst_rate, igst_amount, line_total, serial_id, serial_no, warranty_months
			) VALUES (
				$1,$2,$3,$4,$5,$6,
				$7,$8,$9,$10,$11,$12,
				$13,$14,$15,$16,$17,$18,
				$19,$20,$21,$22,$23,$24
			)`
		_, err = tx.Exec(ctx, itemQ,
			orderID, pID, item.ItemType, hsnCode, sacCode, item.Uom,
			item.Qty, item.Rate, item.LineTotal, item.IsTaxInclusive, item.DiscountPercent, item.DiscountAmount,
			item.TaxableValue, item.GstRate, item.CgstRate, item.CgstAmount, item.SgstRate, item.SgstAmount,
			item.IgstRate, item.IgstAmount, item.LineTotal, item.SerialID, item.SerialNo, item.WarrantyMonths,
		)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to save line item"})
			return
		}

		// Stock & Serial deduction only for physical GOODS
		if item.ItemType == "GOODS" {
			if !allowNegativeStock {
				var avail float64
				_ = tx.QueryRow(ctx, `SELECT COALESCE(current_qty, 0) FROM stocks WHERE shop_id=$1 AND product_id=$2`, shopID, pID).Scan(&avail)
				if avail < item.Qty {
					c.JSON(http.StatusBadRequest, gin.H{
						"success": false,
						"message": fmt.Sprintf("Insufficient stock for %s (Available: %.2f)", item.Name, avail),
					})
					return
				}
			}

			_, err = tx.Exec(ctx, `
				UPDATE stocks SET current_qty = current_qty - $1, updated_at = NOW()
				WHERE shop_id = $2 AND product_id = $3`, item.Qty, shopID, pID)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Stock update failed"})
				return
			}

			// Mark Serial/IMEI SOLD & calculate warranty expiry
			if item.SerialID != nil && *item.SerialID > 0 {
				_, _ = tx.Exec(ctx, `
					UPDATE product_serials
					SET status='SOLD', order_id=$1, customer_id=$2,
					    warranty_start_date=CURRENT_DATE,
					    warranty_end_date=(CURRENT_DATE + ($3 || ' months')::interval)::date,
					    updated_at=NOW()
					WHERE id=$4`, orderID, custPtr, item.WarrantyMonths, *item.SerialID)
			}
		}

		// Product metadata checks (Commission, Installation Ticket, AMC Contract)
		var reqInstall bool
		var commPct float64
		var amcMonths, amcVisits int
		_ = tx.QueryRow(ctx, `
			SELECT COALESCE(requires_installation, false), COALESCE(commission_percent, 0),
			       COALESCE(amc_duration_months, 12), COALESCE(amc_visits_included, 4)
			FROM products WHERE id = $1`, pID).Scan(&reqInstall, &commPct, &amcMonths, &amcVisits)

		if commPct > 0 {
			totalCommission += (item.TaxableValue * commPct) / 100.0
		}

		// Auto-create Installation Job Card if enabled in settings
		if autoInstallJob && reqInstall && customerID > 0 {
			jobNo := fmt.Sprintf("INS-%d-%d", orderID, pID)
			_, _ = tx.Exec(ctx, `
				INSERT INTO service_job_cards (
					job_no, job_type, shop_id, customer_id, product_id, product_name,
					serial_no, warranty_status, original_order_id, reported_issue, status, created_by
				) VALUES ($1,'INSTALLATION',$2,$3,$4,$5,$6,'IN_WARRANTY',$7,'New purchase installation','OPEN',$8)`,
				jobNo, shopID, customerID, pID, item.Name, item.SerialNo, orderID, userPtr)
		}

		// Auto-create AMC Contract if item is an AMC_PLAN
		if item.ItemType == "AMC_PLAN" && customerID > 0 {
			contractNo := fmt.Sprintf("AMC-%d-%d", orderID, pID)
			_, _ = tx.Exec(ctx, `
				INSERT INTO amc_contracts (
					contract_no, shop_id, customer_id, plan_product_id, covered_product,
					serial_no, start_date, end_date, total_visits, contract_value, order_id, status
				) VALUES ($1,$2,$3,$4,$5,$6,CURRENT_DATE,(CURRENT_DATE + ($7 || ' months')::interval)::date,$8,$9,$10,'ACTIVE')`,
				contractNo, shopID, customerID, pID, item.Name, item.SerialNo, amcMonths, amcVisits, item.LineTotal, orderID)
		}
	}

	// 4. Split Payments
	for _, pay := range req.Payments {
		if pay.Amount <= 0 {
			continue
		}
		pmID := pay.PaymodeID
		if pmID == 0 {
			_ = tx.QueryRow(ctx, `SELECT id FROM payment_modes WHERE name ILIKE $1 LIMIT 1`, "%"+pay.Mode+"%").Scan(&pmID)
			if pmID == 0 {
				pmID = 1
			}
		}
		_, _ = tx.Exec(ctx, `
			INSERT INTO order_payments (order_id, paymode_id, amount, reference_no)
			VALUES ($1,$2,$3,$4)`, orderID, pmID, pay.Amount, pay.ReferenceNo)
	}

	// 5. Exchange Item & EMI Finance Details
	if req.ExchangeItem != nil && req.ExchangeItem.AssessedValue > 0 {
		_, _ = tx.Exec(ctx, `
			INSERT INTO order_exchange_items (order_id, shop_id, item_description, serial_or_imei, assessed_value, evaluated_by)
			VALUES ($1,$2,$3,$4,$5,$6)`,
			orderID, shopID, req.ExchangeItem.ItemDescription, req.ExchangeItem.SerialOrImei, req.ExchangeItem.AssessedValue, userPtr)
	}

	if req.FinanceDetails != nil && req.FinanceDetails.LoanAmount > 0 {
		_, _ = tx.Exec(ctx, `
			INSERT INTO order_finance_details (order_id, financer_name, do_number, down_payment, loan_amount, tenure_months)
			VALUES ($1,$2,$3,$4,$5,$6)`,
			orderID, req.FinanceDetails.FinancerName, req.FinanceDetails.DoNumber, req.FinanceDetails.DownPayment, req.FinanceDetails.LoanAmount, req.FinanceDetails.TenureMonths)
	}

	// 6. Customer Ledger Update
	if customerID > 0 {
		netBilledToCustomer := req.TotalAmount - req.ExchangeCreditAmt
		_, err = tx.Exec(ctx, `UPDATE customers SET current_balance = current_balance + $1 WHERE id = $2`, req.BalanceDue, customerID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Balance update failed"})
			return
		}
		var newBal float64
		_ = tx.QueryRow(ctx, `SELECT current_balance FROM customers WHERE id = $1`, customerID).Scan(&newBal)
		_, _ = tx.Exec(ctx, `
			INSERT INTO customer_ledger (customer_id, shop_id, order_id, transaction_date, debit_amount, credit_amount, running_balance, remarks)
			VALUES ($1,$2,$3,NOW(),$4,$5,$6,$7)`,
			customerID, shopID, orderID, netBilledToCustomer, req.PaidAmount, newBal, "Invoice: "+invoiceNo)
	}

	// 7. Mark source Job Card / Quotation as BILLED/CONVERTED
	if req.SourceJobCardID != nil && *req.SourceJobCardID > 0 {
		_, _ = tx.Exec(ctx, `UPDATE service_job_cards SET status='BILLED', billed_order_id=$1 WHERE id=$2`, orderID, *req.SourceJobCardID)
	}
	if req.SourceQuotationID != nil && *req.SourceQuotationID > 0 {
		_, _ = tx.Exec(ctx, `UPDATE quotations SET status='CONVERTED', converted_order_id=$1 WHERE id=$2`, orderID, *req.SourceQuotationID)
	}

	// 8. Salesperson Commission & Audit Log
	if salespersonID > 0 && totalCommission > 0 {
		_, _ = tx.Exec(ctx, `INSERT INTO salesperson_commissions (user_id, order_id, commission_amt) VALUES ($1,$2,$3)`, salespersonID, orderID, totalCommission)
	}
	payloadBytes, _ := json.Marshal(req)
	_, _ = tx.Exec(ctx, `
		INSERT INTO audit_logs (shop_id, user_id, action, entity_name, entity_id, new_data, ip_address)
		VALUES ($1,$2,'CREATE_INVOICE','orders',$3,$4,$5)`,
		shopID, userPtr, orderID, payloadBytes, c.ClientIP())

	if err := tx.Commit(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Commit failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success":    true,
		"message":    "Invoice created successfully",
		"invoice_no": invoiceNo,
		"order_id":   orderID,
	})
}

// CancelInvoice marks invoice CANCELLED (preserves GSTR-1 Table 13 seq) and restores stock + serials
func CancelInvoice(c *gin.Context) {
	ctx := c.Request.Context()
	var req struct {
		OrderID int    `json:"order_id" binding:"required"`
		UserID  int    `json:"user_id"`
		Reason  string `json:"reason"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "order_id required"})
		return
	}

	tx, err := dal.DB.Begin(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "DB error"})
		return
	}
	defer tx.Rollback(ctx)

	var shopID int
	var custID *int
	var balDue float64
	var status, invNo string
	err = tx.QueryRow(ctx, `SELECT shop_id, customer_id, balance_due, status, COALESCE(invoice_no, order_ref) FROM orders WHERE id=$1`, req.OrderID).
		Scan(&shopID, &custID, &balDue, &status, &invNo)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Invoice not found"})
		return
	}
	if status == "CANCELLED" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Already cancelled"})
		return
	}

	// Restore stock & serials
	rows, _ := tx.Query(ctx, `SELECT product_id, weight, serial_id, item_type FROM order_items WHERE order_id=$1`, req.OrderID)
	type restoreRow struct {
		pid      int
		qty      float64
		serialID *int
		itemType string
	}
	var toRestore []restoreRow
	for rows.Next() {
		var r restoreRow
		if err := rows.Scan(&r.pid, &r.qty, &r.serialID, &r.itemType); err == nil {
			toRestore = append(toRestore, r)
		}
	}
	rows.Close()

	for _, r := range toRestore {
		if r.itemType == "GOODS" {
			_, _ = tx.Exec(ctx, `UPDATE stocks SET current_qty = current_qty + $1, updated_at=NOW() WHERE shop_id=$2 AND product_id=$3`, r.qty, shopID, r.pid)
			if r.serialID != nil {
				_, _ = tx.Exec(ctx, `UPDATE product_serials SET status='IN_STOCK', order_id=NULL, customer_id=NULL, updated_at=NOW() WHERE id=$1`, *r.serialID)
			}
		}
	}

	if custID != nil && *custID > 0 && balDue > 0 {
		_, _ = tx.Exec(ctx, `UPDATE customers SET current_balance = current_balance - $1 WHERE id=$2`, balDue, *custID)
	}

	_, _ = tx.Exec(ctx, `UPDATE orders SET status='CANCELLED', cancel_reason=$1, cancelled_at=NOW() WHERE id=$2`, req.Reason, req.OrderID)
	_, _ = tx.Exec(ctx, `
		INSERT INTO audit_logs (shop_id, user_id, action, entity_name, entity_id, new_data)
		VALUES ($1,$2,'CANCEL_INVOICE','orders',$3,$4)`,
		shopID, req.UserID, req.OrderID, fmt.Sprintf(`{"reason": %q, "invoice_no": %q}`, req.Reason, invNo))

	if err := tx.Commit(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Commit failed"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "Invoice cancelled and stock restored"})
}

func GetAvailableSerials(c *gin.Context) {
	ctx := c.Request.Context()
	shopID := AnyToInt(c.Query("shop_id"))
	productID := AnyToInt(c.Query("product_id"))

	rows, err := dal.DB.Query(ctx, `
		SELECT id, serial_no, COALESCE(imei_2, ''), COALESCE(batch_no, '')
		FROM product_serials
		WHERE shop_id = $1 AND product_id = $2 AND status = 'IN_STOCK'
		ORDER BY id ASC`, shopID, productID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Query failed"})
		return
	}
	defer rows.Close()

	list := []gin.H{}
	for rows.Next() {
		var id int
		var sn, imei2, batch string
		if err := rows.Scan(&id, &sn, &imei2, &batch); err == nil {
			list = append(list, gin.H{"id": id, "serial_no": sn, "imei_2": imei2, "batch_no": batch})
		}
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": list})
}

func AddProductSerials(c *gin.Context) {
	ctx := c.Request.Context()
	var req struct {
		ShopID    int      `json:"shop_id" binding:"required"`
		ProductID int      `json:"product_id" binding:"required"`
		Serials   []string `json:"serials" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid input"})
		return
	}

	tx, _ := dal.DB.Begin(ctx)
	defer tx.Rollback(ctx)
	added := 0
	for _, s := range req.Serials {
		s = strings.TrimSpace(s)
		if s == "" {
			continue
		}
		_, err := tx.Exec(ctx, `
			INSERT INTO product_serials (product_id, shop_id, serial_no, status)
			VALUES ($1,$2,$3,'IN_STOCK')
			ON CONFLICT (product_id, serial_no) DO NOTHING`, req.ProductID, req.ShopID, s)
		if err == nil {
			added++
		}
	}
	tx.Commit(ctx)
	c.JSON(http.StatusOK, gin.H{"success": true, "added": added})
}
func GetInvoiceDetail(c *gin.Context) {
	ctx := c.Request.Context()
	orderID := AnyToInt(c.Query("id"))
	if orderID == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invoice ID required"})
		return
	}

	var invNo, createdAt, invType, supType, posCode, status string
	var isInterstate bool
	var subTotal, discAmt, cgst, sgst, igst, roundOff, exchAmt, finAmt, totAmt, paidAmt, balDue float64

	var shopID int
	var sName, sLegal, sLoc, sPin, sPhone, sGstin, sFssai, sUpi, sBank, sAcc, sIfsc, sImg string
	var cName, cPhone, cAddr, cGstin string

	q := `
		SELECT
			COALESCE(o.invoice_no, o.order_ref), TO_CHAR(o.created_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
			COALESCE(o.invoice_type, 'TAX_INVOICE'), COALESCE(o.supply_type, 'B2C'),
			COALESCE(o.place_of_supply_code, '33'), COALESCE(o.is_interstate, false),
			COALESCE(o.sub_total, 0), COALESCE(o.discount_amount, 0),
			COALESCE(o.cgst_amount, 0), COALESCE(o.sgst_amount, 0), COALESCE(o.igst_amount, 0),
			COALESCE(o.round_off, 0), COALESCE(o.exchange_credit_amt, 0), COALESCE(o.finance_amount, 0),
			o.total_amount, COALESCE(o.paid_amount, 0), COALESCE(o.balance_due, 0), COALESCE(o.status, 'COMPLETED'),
			s.id, s.name, COALESCE(s.legal_name, ''), s.location, COALESCE(s.pincode, ''),
			COALESCE(s.contact_phone, ''), COALESCE(s.gstin, ''), COALESCE(s.fssai_no, ''),
			COALESCE(s.upi_id, ''), COALESCE(s.bank_name, ''), COALESCE(s.bank_acc_no, ''),
			COALESCE(s.bank_ifsc, ''), COALESCE(s.image_url, ''),
			COALESCE(c.name, 'Walk-in Customer'), COALESCE(c.phone, ''), COALESCE(c.address, ''), COALESCE(c.gstin, '')
		FROM orders o
		JOIN shops s ON s.id = o.shop_id
		LEFT JOIN customers c ON c.id = o.customer_id
		WHERE o.id = $1`

	err := dal.DB.QueryRow(ctx, q, orderID).Scan(
		&invNo, &createdAt, &invType, &supType, &posCode, &isInterstate,
		&subTotal, &discAmt, &cgst, &sgst, &igst, &roundOff, &exchAmt, &finAmt,
		&totAmt, &paidAmt, &balDue, &status,
		&shopID, &sName, &sLegal, &sLoc, &sPin, &sPhone, &sGstin, &sFssai,
		&sUpi, &sBank, &sAcc, &sIfsc, &sImg,
		&cName, &cPhone, &cAddr, &cGstin,
	)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Invoice not found"})
		return
	}

	itemRows, _ := dal.DB.Query(ctx, `
		SELECT
			p.name, COALESCE(oi.item_type, 'GOODS'),
			COALESCE(NULLIF(oi.hsn_code, ''), oi.sac_code, ''),
			COALESCE(oi.uom, 'PCS'), oi.weight, oi.rate,
			COALESCE(oi.taxable_value, oi.sub_total), COALESCE(oi.gst_rate, 0),
			COALESCE(oi.cgst_amount, 0), COALESCE(oi.sgst_amount, 0), COALESCE(oi.igst_amount, 0),
			COALESCE(NULLIF(oi.line_total, 0), oi.sub_total),
			COALESCE(oi.serial_no, ''), COALESCE(oi.warranty_months, 0)
		FROM order_items oi
		JOIN products p ON p.id = oi.product_id
		WHERE oi.order_id = $1
		ORDER BY oi.id ASC`, orderID)

	items := []gin.H{}
	if itemRows != nil {
		defer itemRows.Close()
		for itemRows.Next() {
			var pName, iType, hsnSac, uom, sn string
			var qty, rate, taxVal, gstRate, iCgst, iSgst, iIgst, lTot float64
			var warM int
			if err := itemRows.Scan(&pName, &iType, &hsnSac, &uom, &qty, &rate, &taxVal, &gstRate, &iCgst, &iSgst, &iIgst, &lTot, &sn, &warM); err == nil {
				items = append(items, gin.H{
					"name": pName, "item_type": iType, "hsn_sac_code": hsnSac, "uom": uom,
					"qty": qty, "rate": rate, "taxable_value": taxVal, "gst_rate": gstRate,
					"cgst_amount": iCgst, "sgst_amount": iSgst, "igst_amount": iIgst,
					"line_total": lTot, "serial_no": sn, "warranty_months": warM,
				})
			}
		}
	}

	title := "TAX INVOICE"
	if invType == "BILL_OF_SUPPLY" {
		title = "BILL OF SUPPLY"
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"id":                   orderID,
			"invoice_no":           invNo,
			"created_at":           createdAt,
			"invoice_type":         invType,
			"title":                title,
			"supply_type":          supType,
			"place_of_supply_code": posCode,
			"is_interstate":        isInterstate,
			"sub_total":            subTotal,
			"discount_amount":      discAmt,
			"cgst_amount":          cgst,
			"sgst_amount":          sgst,
			"igst_amount":          igst,
			"round_off":            roundOff,
			"exchange_credit_amt":  exchAmt,
			"finance_amount":       finAmt,
			"total_amount":         totAmt,
			"paid_amount":          paidAmt,
			"balance_due":          balDue,
			"status":               status,
			"shop": gin.H{
				"id": shopID, "name": sName, "legal_name": sLegal, "location": sLoc,
				"pincode": sPin, "contact_phone": sPhone, "gstin": sGstin, "fssai_no": sFssai,
				"upi_id": sUpi, "bank_name": sBank, "bank_acc_no": sAcc, "bank_ifsc": sIfsc, "image_url": sImg,
			},
			"customer": gin.H{
				"name": cName, "phone": cPhone, "address": cAddr, "gstin": cGstin,
			},
			"items": items,
		},
	})
}
