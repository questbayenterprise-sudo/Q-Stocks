package main

import (
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	_ "github.com/lib/pq"

	bal "github.com/qsports/q-stocks-app/bal"
	dal "github.com/qsports/q-stocks-app/dal"
)

func main() {
	// 1. Initialize Database
	// dal.ConnectPostgres should use os.Getenv("DATABASE_URL") for Render
	err := dal.ConnectPostgres()
	if err != nil {
		log.Fatal("❌ Database connection failed: ", err)
	}
	fmt.Println("✅ Successfully connected to database")

	// Set Gin to Release Mode when running on Render for better performance
	if os.Getenv("RENDER") == "true" {
		gin.SetMode(gin.ReleaseMode)
	}

	router := gin.Default()

	// 2. Universal Middleware (CORS & Security)
	router.Use(func(c *gin.Context) {
		origin := c.Request.Header.Get("Origin")
		if origin != "" {
			c.Writer.Header().Set("Access-Control-Allow-Origin", origin)
		} else {
			c.Writer.Header().Set("Access-Control-Allow-Origin", "http://localhost:5173")
		}

		c.Writer.Header().Set("Access-Control-Allow-Credentials", "true")
		c.Writer.Header().Set("Access-Control-Allow-Headers", "Content-Type, Content-Length, Accept-Encoding, X-CSRF-Token, Authorization, accept, origin, Cache-Control, X-Requested-With")
		c.Writer.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS, GET, PUT, DELETE")

		// Handle Preflight (OPTIONS)
		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}

		c.Next()
	})

	// 3. Ensure Upload Directories Exist and Serve them
	os.MkdirAll("./uploads/shops", 0755)
	os.MkdirAll("./uploads/products", 0755)
	os.MkdirAll("./uploads/users", 0755)
	router.Static("/uploads", "./uploads")

	// 4. API Routes Group (Shared by Web and Mobile)
	api := router.Group("/api")
	{
		// ── Auth, Profile & User Settings ──────────────────────────
		api.POST("/SignIn", bal.SignIn)
		api.POST("/Verify_OTP", bal.Verify_OTP)
		api.POST("/Get_UserProfile", bal.Get_UserProfile)
		api.POST("/Update_Cususer", bal.Update_Cususer)
		api.POST("/Delete_Cususer", bal.Delete_Cususer)
		api.POST("/Del_cus_user", bal.Del_cus_user)
		api.POST("/Get_UserSettings", bal.Get_UserSettings)
		api.POST("/Update_UserSettings", bal.Update_UserSettings)
		api.POST("/Update_user_personal_seettings", bal.Update_user_personal_seettings)
		api.GET("/Get_Cities", bal.Get_Cities)
		api.POST("/Get_Cities", bal.Get_Cities)
		api.POST("/Insert_City", bal.Insert_City)

		// ── Notifications ──────────────────────────────────────────
		api.POST("/GetNotifications", bal.GetNotifications)
		api.POST("/MarkNotificationRead", bal.MarkNotificationRead)
		api.POST("/GetUnreadNotificationCount", bal.GetUnreadNotificationCount)

		// ── Shop Management ────────────────────────────────────────
		api.POST("/Shop_overall_list", bal.Shop_overall_list)
		api.POST("/SaveShop", bal.SaveShop)
		api.POST("/DeleteShop", bal.DeleteShop)

		// ── Product & Service Catalog ──────────────────────────────
		api.POST("/GetProducts", bal.GetProducts)
		api.GET("/GetProductsEnterprise", bal.GetProductsEnterprise)
		api.POST("/SaveProduct", bal.SaveProduct)
		api.POST("/DeleteProduct", bal.DeleteProduct)

		// ── Inventory, Customers & Legacy Sales ────────────────────
		api.POST("/ProcessSale", bal.ProcessSale)
		api.GET("/GetIncomeHistory", bal.GetIncomeHistory)
		api.POST("/SaveIncome", bal.SaveIncome)
		api.GET("/GetStocks", bal.GetStocks)
		api.POST("/UpdateStock", bal.UpdateStock)
		api.POST("/DeleteStock", bal.DeleteStock)
		api.GET("/GetAllCustomers", bal.GetAllCustomers)
		api.POST("/CreateCustomer", bal.CreateCustomer)
		api.GET("/GetInvoiceDetail", bal.GetInvoiceDetail)
		api.POST("/CreateCustomerEnterprise", bal.CreateCustomerEnterprise)
		api.POST("/UpdateCustomer", bal.UpdateCustomer)
		api.DELETE("/DeleteCustomer/:id", bal.DeleteCustomer)
		api.POST("/GetCustomerLedger", bal.GetCustomerLedger)
		api.POST("/GetPendingPayments", bal.GetPendingPayments)

		// ── Dashboard & Offline Sync ───────────────────────────────
		api.POST("/GetShopAnalytics", bal.GetShopAnalytics)
		api.POST("/GetRecentSales", bal.GetRecentSales)
		api.POST("/SyncCustomers", bal.BulkSyncCustomers)
		api.POST("/SyncSuppliers", bal.BulkSyncSuppliers)
		api.POST("/SyncSales", bal.BulkSyncSales)
		api.POST("/SyncPurchases", bal.BulkSyncPurchases)
		api.POST("/SyncExpenses", bal.BulkSyncExpenses)
		api.POST("/SyncStocks", bal.BulkSyncStock)

		// ── Enterprise Billing Settings & Controls ─────────────────
		api.GET("/GetBillingSettings", bal.GetBillingSettings)
		api.POST("/SaveBillingSettings", bal.SaveBillingSettings)
		api.POST("/VerifyManagerPin", bal.VerifyManagerPin)
		api.POST("/ValidateCoupon", bal.ValidateCoupon)

		// ── Enterprise Showroom + Service GST Sales & Serials ──────
		api.POST("/CreateEnterpriseSale", bal.CreateEnterpriseSale)
		api.POST("/CancelInvoice", bal.CancelInvoice)
		api.GET("/GetAvailableSerials", bal.GetAvailableSerials)
		api.POST("/AddProductSerials", bal.AddProductSerials)

		// ── Service Center: Job Cards & AMC ────────────────────────
		api.GET("/GetJobCards", bal.GetJobCards)
		api.POST("/SaveJobCard", bal.SaveJobCard)
		api.POST("/UpdateJobCardStatus", bal.UpdateJobCardStatus)
		api.GET("/GetAmcContracts", bal.GetAmcContracts)

		// ── Cashier Shifts (Z-Report) & GST Returns (GSTR-1 / 3B) ──
		api.POST("/OpenShift", bal.OpenShift)
		api.GET("/GetActiveShift", bal.GetActiveShift)
		api.POST("/CloseShift", bal.CloseShift)
		api.GET("/GetGstr1Report", bal.GetGstr1Report)
		api.GET("/GetGstr3bSummary", bal.GetGstr3bSummary)
		api.GET("/GetBrands", bal.GetBrands)
		api.POST("/SaveBrand", bal.SaveBrand)
		api.POST("/DeleteBrand", bal.DeleteBrand)
		api.POST("/SaveModel", bal.SaveModel)
		api.POST("/DeleteModel", bal.DeleteModel)
		api.GET("/GetModels", bal.GetModels)
		// ── API Health Check ───────────────────────────────────────
		api.GET("/status", func(c *gin.Context) {
			c.JSON(http.StatusOK, gin.H{
				"status": "ok",
				"scope":  "api",
				"time":   time.Now().Format(time.RFC3339),
			})
		})
	}

	// 5. Serve React Static Files
	distPath := "../../Web/dist"
	router.Static("/assets", distPath+"/assets")
	router.StaticFile("/favicon.ico", distPath+"/favicon.ico")
	router.StaticFile("/logo.png", distPath+"/logo.png")
	router.StaticFile("/", distPath+"/index.html")

	// 6. SPA Handler (The Logic Fix for React Router)
	router.NoRoute(func(c *gin.Context) {
		path := c.Request.URL.Path

		// Logic: If someone requests a missing API or Image, return 404.
		// Otherwise, serve index.html to let React handle the page routing.
		if strings.HasPrefix(path, "/api") || strings.HasPrefix(path, "/uploads") {
			c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Resource not found"})
			return
		}

		c.File(distPath + "/index.html")
	})

	// 7. Start Server (Dynamic Port for Render)
	port := os.Getenv("PORT")
	if port == "" {
		port = "5000" // Default for local
	}

	fmt.Printf("🚀 Q-Stocks Enterprise Server starting on http://0.0.0.0:%s\n", port)

	// Use 0.0.0.0 to ensure Render's external network can bind to the process
	if err := router.Run("0.0.0.0:" + port); err != nil {
		log.Fatalf("❌ Server failed: %v", err)
	}
}
