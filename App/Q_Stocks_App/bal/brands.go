package bal

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	dal "github.com/qsports/q-stocks-app/dal"
)

type ModelItem struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
}

type BrandItem struct {
	ID      int         `json:"id"`
	Name    string      `json:"name"`
	LogoURL string      `json:"logo_url"`
	Models  []ModelItem `json:"models"`
}

func GetBrands(c *gin.Context) {
	ctx := c.Request.Context()

	brandRows, err := dal.DB.Query(ctx, `
		SELECT id, name, COALESCE(logo_url, '')
		FROM brands
		WHERE is_active = true
		ORDER BY name ASC`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
		return
	}
	defer brandRows.Close()

	brands := []BrandItem{}
	brandIDs := []int{}

	for brandRows.Next() {
		var b BrandItem
		if err := brandRows.Scan(&b.ID, &b.Name, &b.LogoURL); err == nil {
			b.Models = []ModelItem{}
			brands = append(brands, b)
			brandIDs = append(brandIDs, b.ID)
		}
	}

	if len(brandIDs) > 0 {
		modelsMap := map[int][]ModelItem{}
		modelRows, mErr := dal.DB.Query(ctx, `
			SELECT id, brand_id, name
			FROM product_models
			WHERE brand_id = ANY($1) AND is_active = true
			ORDER BY name ASC`, brandIDs)

		if mErr == nil {
			for modelRows.Next() {
				var mID, bID int
				var mName string
				if err := modelRows.Scan(&mID, &bID, &mName); err == nil {
					modelsMap[bID] = append(modelsMap[bID], ModelItem{ID: mID, Name: mName})
				}
			}
			modelRows.Close()

			for i := range brands {
				if mList, exists := modelsMap[brands[i].ID]; exists {
					brands[i].Models = mList
				}
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": brands})
}

func GetModels(c *gin.Context) {
	ctx := c.Request.Context()
	brandID := AnyToInt(c.Query("brand_id"))

	rows, err := dal.DB.Query(ctx, `
		SELECT m.id, m.brand_id, b.name as brand_name, m.name
		FROM product_models m
		JOIN brands b ON b.id = m.brand_id
		WHERE m.is_active = true AND b.is_active = true
		  AND ($1 = 0 OR m.brand_id = $1)
		ORDER BY b.name ASC, m.name ASC`, brandID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
		return
	}
	defer rows.Close()

	list := []gin.H{}
	for rows.Next() {
		var id, bID int
		var bName, name string
		if err := rows.Scan(&id, &bID, &bName, &name); err == nil {
			list = append(list, gin.H{
				"id":         id,
				"brand_id":   bID,
				"brand_name": bName,
				"name":       name,
			})
		}
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": list})
}

func SaveBrand(c *gin.Context) {
	ctx := c.Request.Context()
	idStr := c.PostForm("id")
	name := strings.TrimSpace(c.PostForm("name"))
	if name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Brand name is required"})
		return
	}

	file, fileErr := c.FormFile("logo")

	var brandID int
	isNew := idStr == "" || idStr == "0"

	if isNew {
		err := dal.DB.QueryRow(ctx, `
			INSERT INTO brands (name, is_active)
			VALUES ($1, true) RETURNING id`, name).Scan(&brandID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Brand already exists or error: " + err.Error()})
			return
		}
	} else {
		brandID, _ = strconv.Atoi(idStr)
		_, err := dal.DB.Exec(ctx, `UPDATE brands SET name = $1 WHERE id = $2`, name, brandID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
			return
		}
	}

	if fileErr == nil {
		uploadDir := "uploads/brands"
		os.MkdirAll(uploadDir, 0755)
		ext := filepath.Ext(file.Filename)
		newFileName := fmt.Sprintf("brand_%d_%d%s", brandID, time.Now().Unix(), ext)
		savePath := filepath.Join(uploadDir, newFileName)
		webPath := filepath.ToSlash(savePath)

		if err := c.SaveUploadedFile(file, savePath); err == nil {
			_, _ = dal.DB.Exec(ctx, `UPDATE brands SET logo_url = $1 WHERE id = $2`, webPath, brandID)
		}
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "id": brandID, "message": "Brand saved"})
}

func DeleteBrand(c *gin.Context) {
	ctx := c.Request.Context()
	var req struct {
		ID int `json:"id" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ID required"})
		return
	}

	_, err := dal.DB.Exec(ctx, `UPDATE brands SET is_active = false WHERE id = $1`, req.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "Brand deactivated"})
}

func SaveModel(c *gin.Context) {
	ctx := c.Request.Context()
	var req struct {
		ID      int    `json:"id"`
		BrandID int    `json:"brand_id" binding:"required"`
		Name    string `json:"name" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Brand and model name required"})
		return
	}

	req.Name = strings.TrimSpace(req.Name)
	if req.ID == 0 {
		query := `
			INSERT INTO product_models (brand_id, name, is_active)
			VALUES ($1, $2, true)
			ON CONFLICT (brand_id, name) DO UPDATE SET is_active = true
			RETURNING id`
		var modelID int
		err := dal.DB.QueryRow(ctx, query, req.BrandID, req.Name).Scan(&modelID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
			return
		}
		c.JSON(http.StatusOK, gin.H{"success": true, "id": modelID, "message": "Model created"})
	} else {
		_, err := dal.DB.Exec(ctx, `UPDATE product_models SET name = $1, brand_id = $2 WHERE id = $3`, req.Name, req.BrandID, req.ID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
			return
		}
		c.JSON(http.StatusOK, gin.H{"success": true, "message": "Model updated"})
	}
}

func DeleteModel(c *gin.Context) {
	ctx := c.Request.Context()
	var req struct {
		ID int `json:"id" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ID required"})
		return
	}

	_, err := dal.DB.Exec(ctx, `UPDATE product_models SET is_active = false WHERE id = $1`, req.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "Model deleted"})
}