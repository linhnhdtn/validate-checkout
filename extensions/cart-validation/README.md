# Cart Validation Extension

Extension Shopify Function để validate tổng giá trị giỏ hàng trước khi checkout dựa trên giới hạn của từng customer.

## Tính năng

- Kiểm tra tổng giá trị giỏ hàng (subtotal)
- So sánh với giới hạn tối đa được cấu hình qua Customer Metafield
- Hiển thị thông báo lỗi khi vượt quá giới hạn
- Có thể set giá trị giới hạn khác nhau cho từng customer (VIP, thường, ...)
- Customer không có metafield sẽ không bị validate
- Chỉ validate khi customer đã đăng nhập

## Cấu hình

Extension sử dụng Customer Metafield để lưu giá trị giới hạn:

- **Owner Type**: `CUSTOMER`
- **Namespace**: `cart_limits`
- **Key**: `max_amount`
- **Type**: `number_decimal`
- **Value**: Giá trị tối đa cho phép cho customer này (ví dụ: `1000000` = 1 triệu đồng)

## Cài đặt

### Bước 1: Lấy Access Token

1. Vào **Shopify Admin** → **Settings** → **Apps and sales channels**
2. Chọn **"Develop apps"**
3. Tạo app mới hoặc chọn app hiện tại
4. Vào tab **"API credentials"**
5. Click **"Configure Admin API scopes"** và bật các quyền sau:
   - `write_metaobject_definitions`
   - `read_metaobjects`
   - `write_metafields`
   - `read_metafields`
6. Save và click **"Install app"**
7. Lấy **Admin API access token** (dạng `shpat_xxxxx...`)

### Bước 2: Chạy Script Setup

```bash
cd extensions/cart-validation

# Tạo Customer Metafield Definition
npm run setup <access-token> <shop-domain>

# Hoặc chạy trực tiếp
node setup-metafield.js <access-token> <shop-domain>
```

**Ví dụ:**

```bash
npm run setup shpat_abc123xyz myshop.myshopify.com
```

**Kết quả:**

```
🚀 Bắt đầu setup Customer Metafield cho Cart Validation

📍 Shop: myshop.myshopify.com
📦 Namespace: cart_limits
🔑 Key: max_amount
👥 Owner Type: CUSTOMER

🔧 Đang tạo Metafield Definition...
✅ Đã tạo Metafield Definition thành công!

✨ Metafield Definition đã được tạo!

📝 Cách set giá trị cho từng customer:
...
```

### Bước 3: Set Giá Trị Cho Từng Customer

**Cách 1: Qua Shopify Admin**

1. Vào **Shopify Admin** → **Customers**
2. Chọn customer cần set giới hạn
3. Trong trang customer detail, cuộn xuống phần **"Metafields"**
4. Tìm metafield **cart_limits.max_amount**
5. Nhập giá trị (ví dụ: `1000000` cho 1 triệu đồng)
6. Save

**Cách 2: Qua GraphQL API (hàng loạt)**

```graphql
mutation {
  metafieldsSet(metafields: [
    {
      ownerId: "gid://shopify/Customer/123456789"
      namespace: "cart_limits"
      key: "max_amount"
      type: "number_decimal"
      value: "1000000"
    }
  ]) {
    metafields { id value }
    userErrors { field message }
  }
}
```

### Bước 4: Build và Deploy Extension

```bash
# Build extension thành WASM
npm run build

# Deploy lên Shopify
cd ../..  # về root folder
shopify app deploy
```

## Sử dụng

Sau khi deploy, extension sẽ tự động chạy khi khách hàng thêm sản phẩm vào giỏ hàng hoặc checkout.

### Thay đổi giá trị giới hạn

**Cách 1: Qua Shopify Admin (Không cần rebuild)**

1. Vào **Shopify Admin** → **Settings** → **Custom data**
2. Chọn **Shops**
3. Tìm metafield **cart_limits.max_amount**
4. Thay đổi giá trị (ví dụ: `2000000` = 2 triệu đồng)
5. Save

**Cách 2: Chạy lại script setup**

```bash
npm run setup shpat_abc123xyz myshop.myshopify.com 2000000
```

### Thông báo lỗi

Khi tổng giá trị giỏ hàng vượt quá giới hạn, khách hàng sẽ thấy thông báo:

```
Tổng giá trị đơn hàng (1.500.000 đ) vượt quá giới hạn tối đa (1.000.000 đ)
```

## Development

### Build types từ GraphQL

```bash
npm run typegen
```

### Run tests

```bash
npm test
```

### Preview function locally

```bash
npm run preview
```

## Cấu trúc files

```
cart-validation/
├── src/
│   ├── index.ts                              # Entry point
│   ├── cart_validations_generate_run.ts      # Logic validation
│   └── cart_validations_generate_run.graphql # GraphQL query
├── generated/
│   └── api.ts                                # Auto-generated types
├── dist/
│   └── function.wasm                         # Compiled WASM
├── setup-metafield.js                        # Script setup tự động
├── package.json
├── shopify.extension.toml                    # Extension config
└── README.md                                 # File này
```

## GraphQL Query

Extension query các thông tin sau:

```graphql
query CartValidationsGenerateRunInput {
    cart {
        cost {
            subtotalAmount {
                amount
            }
        }
    }
    shop {
        metafield(namespace: "cart_limits", key: "max_amount") {
            value
        }
    }
}
```

## Logic Validation

1. Lấy tổng giá tiền từ `cart.cost.subtotalAmount.amount`
2. Lấy giá trị giới hạn từ `shop.metafield.value`
3. So sánh: nếu `cartTotal > maxAmount` → tạo validation error
4. Error target: `$.cart` (block toàn bộ checkout)

## Troubleshooting

### Script setup báo lỗi "Access denied"

→ Kiểm tra lại API scopes trong app settings, đảm bảo đã bật đủ quyền

### Extension không chặn checkout

→ Kiểm tra:
1. Extension đã được deploy và activate chưa
2. Shop metafield có giá trị chưa
3. Giá trị metafield có đúng format number không

### Muốn tắt validation tạm thời

→ Xóa giá trị metafield hoặc set = 0 hoặc số rất lớn (999999999)

## API Version

- Shopify API: `2025-01`
- Extension API: `2025-07`
- Function SDK: `@shopify/shopify_function@2.0.0`

## License

UNLICENSED
