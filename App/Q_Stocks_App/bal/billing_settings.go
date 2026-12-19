package bal

import (
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	dal "github.com/qsports/q-stocks-app/dal"
)

type BillingSettings struct {
	ID                     int     `json:"id"`
	ShopID                 *int    `json:"shop_id"`
	EnableGST              bool    `json:"enable_gst"`
	GstRegType             string  `json:"gst_reg_type"`
	CompositionRate        float64 `json:"composition_rate"`
	TurnoverAbove5Cr       bool    `json:"turnover_above_5cr"`
	DefaultTaxInclusive    bool    `json:"default_tax_inclusive"`
	EnableEInvoicing       bool    `json:"enable_einvoicing"`
	EwayBillThreshold      float64 `json:"eway_bill_threshold"`
	InvoicePrefix          string  `json:"invoice_prefix"`
	ResetFyYearly          bool    `json:"reset_fy_yearly"`
	PrintFormat            string  `json:"print_format"`
	ShowHsnOnBill          bool    `json:"show_hsn_on_bill"`
	ShowTaxBreakup         bool    `json:"show_tax_breakup"`
	ShowFssaiOnBill        bool    `json:"show_fssai_on_bill"`
	ShowUpiQrOnBill        bool    `json:"show_upi_qr_on_bill"`
	ShowBankDetails        bool    `json:"show_bank_details"`
	EnableRoundOff         bool    `json:"enable_round_off"`
	InvoiceTerms           string  `json:"invoice_terms"`
	AllowNegativeStock     bool    `json:"allow_negative_stock"`
	AllowItemDiscount      bool    `json:"allow_item_discount"`
	AllowBillDiscount      bool    `json:"allow_bill_discount"`
	EnableWeighingScale    bool    `json:"enable_weighing_scale"`
	AutoWhatsappShare      bool    `json:"auto_whatsapp_share"`
	EnableServiceModule    bool    `json:"enable_service_module"`
	EnableSerialTracking   bool    `json:"enable_serial_tracking"`
	EnableQuotations       bool    `json:"enable_quotations"`
	EnableExchangeModule   bool    `json:"enable_exchange_module"`
	EnableEmiTracking      bool    `json:"enable_emi_tracking"`
	EnableLoyaltyPoints    bool    `json:"enable_loyalty_points"`
	LoyaltyEarnPer100      float64 `json:"loyalty_earn_per_100"`
	LoyaltyPointValue      float64 `json:"loyalty_point_value"`
	EnableShiftClosing     bool    `json:"enable_shift_closing"`
	AutoCreateInstallJob   bool    `json:"auto_create_install_job"`
	MaxCashierDiscountPct  float64 `json:"max_cashier_discount_pct"`
	RequireMgrPinCancel    bool    `json:"require_mgr_pin_cancel"`
	RequireMgrPinPriceChg  bool    `json:"require_mgr_pin_price_chg"`
	EnableSalespersonTrack bool    `json:"enable_salesperson_track"`
	PrefixLocked           bool    `json:"prefix_locked"` // Computed: true if invoices already issued in current FY
}

func GetBillingSettings(c *gin.Context) {
	ctx := c.Request.Context()
	shopID := AnyToInt(c.Query("shop_id"))

	// Prefer shop-specific row if exists, otherwise fallback to global (shop_id IS NULL)
	query := `
		SELECT
			id, shop_id, enable_gst, gst_reg_type, composition_rate,
			turnover_above_5cr, default_tax_inclusive, enable_einvoicing, eway_bill_threshold,
			invoice_prefix, reset_fy_yearly, print_format, show_hsn_on_bill,
			show_tax_breakup, show_fssai_on_bill, show_upi_qr_on_bill, show_bank_details,
			enable_round_off, COALESCE(invoice_terms, ''),
			allow_negative_stock, allow_item_discount, allow_bill_discount,
			enable_weighing_scale, auto_whatsapp_share,
			enable_service_module, enable_serial_tracking, enable_quotations,
			enable_exchange_module, enable_emi_tracking, enable_loyalty_points,
			loyalty_earn_per_100, loyalty_point_value, enable_shift_closing,
			auto_create_install_job, max_cashier_discount_pct,
			require_mgr_pin_cancel, require_mgr_pin_price_chg, enable_salesperson_track
		FROM tbl_billing_settings
		WHERE ($1 > 0 AND shop_id = $1) OR shop_id IS NULL
		ORDER BY shop_id NULLS LAST
		LIMIT 1`

	var s BillingSettings
	err := dal.DB.QueryRow(ctx, query, shopID).Scan(
		&s.ID, &s.ShopID, &s.EnableGST, &s.GstRegType, &s.CompositionRate,
		&s.TurnoverAbove5Cr, &s.DefaultTaxInclusive, &s.EnableEInvoicing, &s.EwayBillThreshold,
		&s.InvoicePrefix, &s.ResetFyYearly, &s.PrintFormat, &s.ShowHsnOnBill,
		&s.ShowTaxBreakup, &s.ShowFssaiOnBill, &s.ShowUpiQrOnBill, &s.ShowBankDetails,
		&s.EnableRoundOff, &s.InvoiceTerms,
		&s.AllowNegativeStock, &s.AllowItemDiscount, &s.AllowBillDiscount,
		&s.EnableWeighingScale, &s.AutoWhatsappShare,
		&s.EnableServiceModule, &s.EnableSerialTracking, &s.EnableQuotations,
		&s.EnableExchangeModule, &s.EnableEmiTracking, &s.EnableLoyaltyPoints,
		&s.LoyaltyEarnPer100, &s.LoyaltyPointValue, &s.EnableShiftClosing,
		&s.AutoCreateInstallJob, &s.MaxCashierDiscountPct,
		&s.RequireMgrPinCancel, &s.RequireMgrPinPriceChg, &s.EnableSalespersonTrack,
	)
	if err != nil {
		log.Printf("[SETTINGS] GetBillingSettings error: %v", err)
		c.JSON(http.StatusOK, gin.H{"success": true, "data": gin.H{}})
		return
	}

	// Check if invoices exist in current FY to inform UI whether prefix is locked
	fy := getFinancialYear(time.Now()) // Uses getFinancialYear in enterprise_sales.go
	var issuedCount int
	_ = dal.DB.QueryRow(ctx, `
		SELECT COALESCE(SUM(last_number), 0)
		FROM invoice_sequences
		WHERE ($1 = 0 OR shop_id = $1) AND financial_year = $2`,
		shopID, fy,
	).Scan(&issuedCount)
	s.PrefixLocked = issuedCount > 0

	c.JSON(http.StatusOK, gin.H{"success": true, "data": s})
}

func SaveBillingSettings(c *gin.Context) {
	ctx := c.Request.Context()
	var req BillingSettings
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid settings payload"})
		return
	}

	req.InvoicePrefix = strings.ToUpper(strings.TrimSpace(req.InvoicePrefix))
	if req.InvoicePrefix == "" {
		req.InvoicePrefix = "QS"
	}
	if req.GstRegType == "" {
		req.GstRegType = "REGULAR"
	}
	if req.PrintFormat == "" {
		req.PrintFormat = "A4"
	}

	// Handle global (shop_id IS NULL) vs shop-specific upsert safely
	var existingID int
	var checkErr error
	if req.ShopID == nil || *req.ShopID == 0 {
		checkErr = dal.DB.QueryRow(ctx, `SELECT id FROM tbl_billing_settings WHERE shop_id IS NULL LIMIT 1`).Scan(&existingID)
		req.ShopID = nil
	} else {
		checkErr = dal.DB.QueryRow(ctx, `SELECT id FROM tbl_billing_settings WHERE shop_id = $1 LIMIT 1`, *req.ShopID).Scan(&existingID)
	}

	prefixKeptLocked := false
	if checkErr != nil {
		insertQ := `
			INSERT INTO tbl_billing_settings (
				shop_id, enable_gst, gst_reg_type, composition_rate,
				turnover_above_5cr, default_tax_inclusive, enable_einvoicing, eway_bill_threshold,
				invoice_prefix, reset_fy_yearly, print_format, show_hsn_on_bill,
				show_tax_breakup, show_fssai_on_bill, show_upi_qr_on_bill, show_bank_details,
				enable_round_off, invoice_terms,
				allow_negative_stock, allow_item_discount, allow_bill_discount,
				enable_weighing_scale, auto_whatsapp_share,
				enable_service_module, enable_serial_tracking, enable_quotations,
				enable_exchange_module, enable_emi_tracking, enable_loyalty_points,
				loyalty_earn_per_100, loyalty_point_value, enable_shift_closing,
				auto_create_install_job, max_cashier_discount_pct,
				require_mgr_pin_cancel, require_mgr_pin_price_chg, enable_salesperson_track,
				updated_at
			) VALUES (
				$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,
				$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,$36,$37,NOW()
			) RETURNING id`
		err := dal.DB.QueryRow(ctx, insertQ,
			req.ShopID, req.EnableGST, req.GstRegType, req.CompositionRate,
			req.TurnoverAbove5Cr, req.DefaultTaxInclusive, req.EnableEInvoicing, req.EwayBillThreshold,
			req.InvoicePrefix, req.ResetFyYearly, req.PrintFormat, req.ShowHsnOnBill,
			req.ShowTaxBreakup, req.ShowFssaiOnBill, req.ShowUpiQrOnBill, req.ShowBankDetails,
			req.EnableRoundOff, req.InvoiceTerms,
			req.AllowNegativeStock, req.AllowItemDiscount, req.AllowBillDiscount,
			req.EnableWeighingScale, req.AutoWhatsappShare,
			req.EnableServiceModule, req.EnableSerialTracking, req.EnableQuotations,
			req.EnableExchangeModule, req.EnableEmiTracking, req.EnableLoyaltyPoints,
			req.LoyaltyEarnPer100, req.LoyaltyPointValue, req.EnableShiftClosing,
			req.AutoCreateInstallJob, req.MaxCashierDiscountPct,
			req.RequireMgrPinCancel, req.RequireMgrPinPriceChg, req.EnableSalespersonTrack,
		).Scan(&existingID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
			return
		}
	} else {
		// Prevent mid-year GST invoice prefix change if bills already exist in current FY
		fy := getFinancialYear(time.Now())
		var issuedCount int
		_ = dal.DB.QueryRow(ctx, `
			SELECT COALESCE(SUM(last_number), 0)
			FROM invoice_sequences
			WHERE ($1::int IS NULL OR shop_id = $1) AND financial_year = $2`,
			req.ShopID, fy,
		).Scan(&issuedCount)

		if issuedCount > 0 {
			var oldPrefix string
			_ = dal.DB.QueryRow(ctx, `SELECT invoice_prefix FROM tbl_billing_settings WHERE id = $1`, existingID).Scan(&oldPrefix)
			if oldPrefix != "" && oldPrefix != req.InvoicePrefix {
				req.InvoicePrefix = oldPrefix
				prefixKeptLocked = true
			}
		}

		updateQ := `
			UPDATE tbl_billing_settings SET
				enable_gst=$1, gst_reg_type=$2, composition_rate=$3,
				turnover_above_5cr=$4, default_tax_inclusive=$5, enable_einvoicing=$6, eway_bill_threshold=$7,
				invoice_prefix=$8, reset_fy_yearly=$9, print_format=$10, show_hsn_on_bill=$11,
				show_tax_breakup=$12, show_fssai_on_bill=$13, show_upi_qr_on_bill=$14, show_bank_details=$15,
				enable_round_off=$16, invoice_terms=$17,
				allow_negative_stock=$18, allow_item_discount=$19, allow_bill_discount=$20,
				enable_weighing_scale=$21, auto_whatsapp_share=$22,
				enable_service_module=$23, enable_serial_tracking=$24, enable_quotations=$25,
				enable_exchange_module=$26, enable_emi_tracking=$27, enable_loyalty_points=$28,
				loyalty_earn_per_100=$29, loyalty_point_value=$30, enable_shift_closing=$31,
				auto_create_install_job=$32, max_cashier_discount_pct=$33,
				require_mgr_pin_cancel=$34, require_mgr_pin_price_chg=$35, enable_salesperson_track=$36,
				updated_at=NOW()
			WHERE id=$37`
		_, err := dal.DB.Exec(ctx, updateQ,
			req.EnableGST, req.GstRegType, req.CompositionRate,
			req.TurnoverAbove5Cr, req.DefaultTaxInclusive, req.EnableEInvoicing, req.EwayBillThreshold,
			req.InvoicePrefix, req.ResetFyYearly, req.PrintFormat, req.ShowHsnOnBill,
			req.ShowTaxBreakup, req.ShowFssaiOnBill, req.ShowUpiQrOnBill, req.ShowBankDetails,
			req.EnableRoundOff, req.InvoiceTerms,
			req.AllowNegativeStock, req.AllowItemDiscount, req.AllowBillDiscount,
			req.EnableWeighingScale, req.AutoWhatsappShare,
			req.EnableServiceModule, req.EnableSerialTracking, req.EnableQuotations,
			req.EnableExchangeModule, req.EnableEmiTracking, req.EnableLoyaltyPoints,
			req.LoyaltyEarnPer100, req.LoyaltyPointValue, req.EnableShiftClosing,
			req.AutoCreateInstallJob, req.MaxCashierDiscountPct,
			req.RequireMgrPinCancel, req.RequireMgrPinPriceChg, req.EnableSalespersonTrack,
			existingID,
		)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
			return
		}
	}

	msg := "Billing settings saved"
	if prefixKeptLocked {
		msg = "Settings saved (invoice prefix kept locked for current financial year)"
	}

	c.JSON(http.StatusOK, gin.H{
		"success":       true,
		"message":       msg,
		"id":            existingID,
		"prefix_locked": prefixKeptLocked,
	})
}

// VerifyManagerPin validates Admin/Store Manager approval PIN (stored in users.password_hash or acccode)
func VerifyManagerPin(c *gin.Context) {
	ctx := c.Request.Context()
	var req struct {
		Pin    string      `json:"pin" binding:"required"`
		ShopID interface{} `json:"shop_id"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "PIN is required"})
		return
	}

	query := `
		SELECT u.id, u.username
		FROM users u
		JOIN user_roles ur ON ur.user_id = u.id
		JOIN roles r ON r.id = ur.role_id
		WHERE u.is_active = true
		  AND LOWER(r.role_name) IN ('admin', 'store manager', 'manager', 'owner')
		  AND (COALESCE(u.password_hash, '') = $1 OR COALESCE(u.acccode, '') = $1)
		LIMIT 1`

	var mgrID int
	var mgrName string
	err := dal.DB.QueryRow(ctx, query, strings.TrimSpace(req.Pin)).Scan(&mgrID, &mgrName)
	if err != nil {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "Invalid Manager PIN"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success":      true,
		"manager_id":   mgrID,
		"manager_name": mgrName,
	})
}

func ValidateCoupon(c *gin.Context) {
	ctx := c.Request.Context()
	var req struct {
		Code       string  `json:"code" binding:"required"`
		BillAmount float64 `json:"bill_amount"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Coupon code required"})
		return
	}

	var id int
	var discType string
	var discVal, minBill float64
	var maxDisc *float64
	query := `
		SELECT id, discount_type, discount_value, min_bill_amount, max_discount
		FROM coupons
		WHERE UPPER(code) = UPPER($1)
		  AND is_active = true
		  AND (valid_from IS NULL OR valid_from <= CURRENT_DATE)
		  AND (valid_to IS NULL OR valid_to >= CURRENT_DATE)
		  AND (usage_limit IS NULL OR used_count < usage_limit)
		LIMIT 1`

	err := dal.DB.QueryRow(ctx, query, strings.TrimSpace(req.Code)).Scan(&id, &discType, &discVal, &minBill, &maxDisc)
	if err != nil {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "Invalid or expired coupon"})
		return
	}
	if req.BillAmount < minBill {
		c.JSON(http.StatusOK, gin.H{"success": false, "message": "Minimum bill requirement not met"})
		return
	}

	discount := discVal
	if discType == "PERCENT" {
		discount = (req.BillAmount * discVal) / 100.0
		if maxDisc != nil && discount > *maxDisc {
			discount = *maxDisc
		}
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "coupon_id": id, "discount_amount": discount})
}
