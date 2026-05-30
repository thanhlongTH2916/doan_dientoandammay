const express = require('express');
const { Pool } = require('pg');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Cấu hình để đọc dữ liệu JSON gửi lên từ Frontend
app.use(express.json());

// Cấu hình định tuyến cho thư mục chứa Frontend (public)
app.use(express.static(path.join(__dirname, 'public')));

// ==========================================
// KẾT NỐI DATABASE POSTGRESQL TRÊN CLOUD
// ==========================================
// Biến DATABASE_URL sẽ được cấu hình trên Render Environment Variables khi deploy
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: {
        rejectUnauthorized: false // Bắt buộc phải có để kết nối an toàn với Cloud DB (Render, AWS)
    }
});

// Kiểm tra kết nối Database khi khởi động Server
pool.connect((err, client, release) => {
    if (err) {
        return console.error('❌ Lỗi kết nối Database:', err.stack);
    }
    console.log('✅ Đã kết nối thành công tới PostgreSQL Cloud!');
    release();
});

// Tự động tạo bảng nếu chưa có (Phòng trường hợp bạn chưa tạo bảng thủ công)
const initDb = async () => {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS menu (
                id SERIAL PRIMARY KEY,
                ten_mon VARCHAR(100) NOT NULL,
                gia INT NOT NULL
            );
        `);
        await pool.query(`
            CREATE TABLE IF NOT EXISTS dat_ban (
                id SERIAL PRIMARY KEY,
                ten_khach VARCHAR(100) NOT NULL,
                sdt VARCHAR(15) NOT NULL,
                so_luong INT NOT NULL,
                ngay_dat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);
        console.log("✅ Đồng bộ cấu trúc bảng Database hoàn tất.");
    } catch (err) {
        console.error("❌ Lỗi khởi tạo bảng:", err);
    }
};
initDb();

// 1. API lấy danh sách món ăn (Dành cho index.html)
app.get('/api/menu', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM menu ORDER BY id DESC');
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Lỗi Server không thể lấy menu" });
    }
});

// 2. API Khách đặt bàn (Dành cho index.html)
app.post('/api/dat-ban', async (req, res) => {
    const { name, phone, guests } = req.body;
    try {
        const queryText = 'INSERT INTO dat_ban(ten_khach, sdt, so_luong) VALUES($1, $2, $3) RETURNING *';
        const result = await pool.query(queryText, [name, phone, guests]);
        res.status(201).json({ success: true, data: result.rows[0] });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Lỗi Server không thể lưu thông tin đặt bàn" });
    }
});

// 3. API Thêm món ăn mới (Dành cho admin.html)
app.post('/api/them-mon', async (req, res) => {
    const { ten_mon, gia } = req.body;
    try {
        const queryText = 'INSERT INTO menu(ten_mon, gia) VALUES($1, $2) RETURNING *';
        const result = await pool.query(queryText, [ten_mon, gia]);
        res.status(201).json({ success: true, data: result.rows[0] });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Lỗi Server không thể thêm món mới" });
    }
});

// 4. API Lấy danh sách khách đã đặt bàn (Dành cho admin.html)
app.get('/api/danh-sach-dat-ban', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM dat_ban ORDER BY ngay_dat DESC');
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Lỗi Server không thể lấy danh sách đặt bàn" });
    }
});

// Lắng nghe cổng kết nối
app.listen(PORT, () => {
    console.log(`🚀 Web Server đang chạy tại cổng: ${PORT}`);
});