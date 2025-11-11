#!/usr/bin/env node

/**
 * Script để tạo Customer Metafield Definition cho cart validation
 * Chạy: node setup-metafield.js <access-token> <shop-domain>
 *
 * Ví dụ: node setup-metafield.js shpat_xxxxx myshop.myshopify.com
 */

const https = require('https');

const METAFIELD_NAMESPACE = 'cart_limits';
const METAFIELD_KEY = 'max_amount';

// Lấy arguments từ command line
const [, , accessToken, shopDomain] = process.argv;

if (!accessToken || !shopDomain) {
    console.error('❌ Thiếu tham số!');
    console.log('\nCách sử dụng:');
    console.log('  node setup-metafield.js <access-token> <shop-domain>');
    console.log('\nVí dụ:');
    console.log('  node setup-metafield.js shpat_xxxxx myshop.myshopify.com');
    console.log('\nĐể lấy access token:');
    console.log('  1. Vào Shopify Admin > Settings > Apps and sales channels');
    console.log('  2. Chọn "Develop apps" > Tạo app mới hoặc chọn app hiện tại');
    console.log('  3. Tab "API credentials" > Tạo Admin API access token');
    console.log('  4. Phải bật quyền: write_metaobject_definitions, read_metaobjects');
    process.exit(1);
}

async function makeGraphQLRequest(query, variables = {}) {
    return new Promise((resolve, reject) => {
        const data = JSON.stringify({ query, variables });

        const options = {
            hostname: shopDomain,
            path: '/admin/api/2025-01/graphql.json',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Shopify-Access-Token': accessToken,
                'Content-Length': data.length
            }
        };

        const req = https.request(options, (res) => {
            let body = '';

            res.on('data', (chunk) => {
                body += chunk;
            });

            res.on('end', () => {
                try {
                    const response = JSON.parse(body);
                    if (response.errors) {
                        reject(new Error(JSON.stringify(response.errors, null, 2)));
                    } else {
                        resolve(response.data);
                    }
                } catch (e) {
                    reject(e);
                }
            });
        });

        req.on('error', reject);
        req.write(data);
        req.end();
    });
}

async function createMetafieldDefinition() {
    console.log('🔧 Đang tạo Metafield Definition...');

    const mutation = `
        mutation CreateMetafieldDefinition($definition: MetafieldDefinitionInput!) {
            metafieldDefinitionCreate(definition: $definition) {
                createdDefinition {
                    id
                    name
                    namespace
                    key
                    type {
                        name
                    }
                }
                userErrors {
                    field
                    message
                }
            }
        }
    `;

    const variables = {
        definition: {
            name: 'Cart Maximum Amount',
            namespace: METAFIELD_NAMESPACE,
            key: METAFIELD_KEY,
            description: 'Giá trị tối đa cho phép trong giỏ hàng cho customer này',
            type: 'number_decimal',
            ownerType: 'CUSTOMER'
        }
    };

    try {
        const result = await makeGraphQLRequest(mutation, variables);

        if (result.metafieldDefinitionCreate.userErrors.length > 0) {
            const errors = result.metafieldDefinitionCreate.userErrors;
            // Kiểm tra xem có phải lỗi "already exists" không
            const alreadyExists = errors.some(e =>
                e.message.includes('already exists') ||
                e.message.includes('taken')
            );

            if (alreadyExists) {
                console.log('ℹ️  Metafield definition đã tồn tại, bỏ qua bước này');
                return true;
            } else {
                console.error('❌ Lỗi khi tạo metafield definition:');
                console.error(JSON.stringify(errors, null, 2));
                return false;
            }
        }

        console.log('✅ Đã tạo Metafield Definition thành công!');
        console.log(JSON.stringify(result.metafieldDefinitionCreate.createdDefinition, null, 2));
        return true;
    } catch (error) {
        console.error('❌ Lỗi:', error.message);
        return false;
    }
}

async function showInstructions() {
    console.log('\n📝 Cách set giá trị cho từng customer:');
    console.log('\n=== Cách 1: Qua Shopify Admin ===');
    console.log('  1. Vào Shopify Admin > Customers');
    console.log('  2. Chọn customer cần set giới hạn');
    console.log('  3. Trong trang customer detail, cuộn xuống phần "Metafields"');
    console.log('  4. Tìm metafield "cart_limits.max_amount"');
    console.log('  5. Nhập giá trị (ví dụ: 1000000 cho 1 triệu đồng)');
    console.log('  6. Save');

    console.log('\n=== Cách 2: Qua GraphQL API (hàng loạt) ===');
    console.log('  Sử dụng mutation metafieldsSet với customerId');
    console.log('  Ví dụ code:');
    console.log(`
    mutation {
      metafieldsSet(metafields: [
        {
          ownerId: "gid://shopify/Customer/123456789"
          namespace: "${METAFIELD_NAMESPACE}"
          key: "${METAFIELD_KEY}"
          type: "number_decimal"
          value: "1000000"
        }
      ]) {
        metafields { id value }
        userErrors { field message }
      }
    }
    `);

    console.log('\n💡 Lưu ý:');
    console.log('  - Chỉ customer có metafield này mới bị giới hạn');
    console.log('  - Customer không có metafield sẽ không bị validate');
    console.log('  - Có thể set giá trị khác nhau cho từng customer (VIP, thường, ...)');
}

async function main() {
    console.log('🚀 Bắt đầu setup Customer Metafield cho Cart Validation\n');
    console.log(`📍 Shop: ${shopDomain}`);
    console.log(`📦 Namespace: ${METAFIELD_NAMESPACE}`);
    console.log(`🔑 Key: ${METAFIELD_KEY}`);
    console.log(`👥 Owner Type: CUSTOMER\n`);

    // Tạo metafield definition
    const defSuccess = await createMetafieldDefinition();
    if (!defSuccess) {
        console.error('\n❌ Setup thất bại!');
        process.exit(1);
    }

    console.log('\n✨ Metafield Definition đã được tạo!');

    // Hiển thị hướng dẫn set giá trị
    await showInstructions();

    console.log('\n📝 Bước tiếp theo:');
    console.log('  1. Set giá trị metafield cho từng customer (xem hướng dẫn ở trên)');
    console.log('  2. Build extension: npm run build');
    console.log('  3. Deploy extension: shopify app deploy');
}

main().catch(error => {
    console.error('💥 Lỗi không mong muốn:', error);
    process.exit(1);
});
