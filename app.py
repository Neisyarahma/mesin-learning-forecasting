import os
import pandas as pd
import numpy as np
from flask import Flask, jsonify, render_template, request
from sklearn.linear_model import LinearRegression

app = Flask(__name__, template_folder='templates', static_folder='static')

# Path file CSV di dalam folder data proyek (siap di-upload ke GitHub/ZIP)
DATA_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
CSV_FILES = {
    'country': os.path.join(DATA_PATH, 'country.csv'),
    'customer': os.path.join(DATA_PATH, 'customer.csv'),
    'product': os.path.join(DATA_PATH, 'product.csv'),
    'invoice': os.path.join(DATA_PATH, 'invoice.csv'),
    'invoice_item': os.path.join(DATA_PATH, 'invoice_item (1).csv')
}

def generate_mock_data():
    """Menghasilkan data buatan (mock data) jika file asli di Downloads tidak ditemukan."""
    print("[WARNING] Menggunakan data tiruan (mock data) karena file CSV asli tidak ditemukan di Downloads.")
    
    # 1. Country
    df_country = pd.DataFrame([
        [1, 'United Kingdom'], [2, 'Germany'], [3, 'France'], [4, 'Spain'], [5, 'Netherlands']
    ], columns=['country_id', 'Country'])
    
    # 2. Customer
    df_customer = pd.DataFrame([
        [17850, 1], [13047, 1], [12583, 3], [13748, 1], [15100, 1],
        [15291, 2], [14688, 1], [12431, 4], [14646, 5], [17511, 1]
    ], columns=['CustomerID', 'country_id'])
    
    # 3. Product
    df_product = pd.DataFrame([
        ['85123A', 'WHITE HANGING HEART T-LIGHT HOLDER', 2.55],
        ['71053', 'WHITE METAL LANTERN', 3.39],
        ['84406B', 'CREAM CUPID HEARTS COAT HANGER', 2.75],
        ['84029G', 'KNITTED UNION FLAG HOT WATER BOTTLE', 3.39],
        ['84029E', 'RED WOOLLY HOTHERS BOTTLE', 3.75],
        ['22752', 'SET 7 BABUSHKA NESTING BOXES', 7.65],
        ['21730', 'GLASS STAR FROSTED T-LIGHT HOLDER', 4.25]
    ], columns=['StockCode', 'Description', 'UnitPrice_prod'])
    
    # 4. Invoice
    df_invoice = pd.DataFrame([
        ['536365', '2026-06-01 08:26:00', 17850],
        ['536366', '2026-06-01 08:28:00', 17850],
        ['536367', '2026-06-01 08:34:00', 13047],
        ['536368', '2026-06-01 08:34:00', 13047],
        ['536369', '2026-06-01 08:35:00', 13047],
        ['536370', '2026-06-01 08:45:00', 12583],
        ['536371', '2026-06-01 09:00:00', 13748]
    ], columns=['InvoiceNo', 'InvoiceDate', 'CustomerID'])
    
    # 5. Invoice Item
    df_invoice_item = pd.DataFrame([
        [1, '536365', '85123A', 6, 2.55],
        [2, '536365', '71053', 6, 3.39],
        [3, '536365', '84406B', 8, 2.75],
        [4, '536366', '22752', 2, 7.65],
        [5, '536367', '84029G', 6, 3.39],
        [6, '536367', '21730', 6, 4.25],
        [7, '536368', '22752', 3, 7.65],
        [8, '536369', '84029E', 4, 3.75],
        [9, '536370', '21730', 12, 4.25],
        [10, '536371', '85123A', 32, 2.55]
    ], columns=['item_id', 'InvoiceNo', 'StockCode', 'Quantity', 'UnitPrice'])
    
    return df_country, df_customer, df_product, df_invoice, df_invoice_item

def load_and_normalize_data():
    """Memuat data dari CSV lokal atau menghasilkan mock data, lalu melakukan normalisasi."""
    try:
        # Membaca 5 file CSV asli hasil ekspor dari Downloads
        df_country = pd.read_csv(CSV_FILES['country'])
        df_customer = pd.read_csv(CSV_FILES['customer'])
        df_product = pd.read_csv(CSV_FILES['product'])
        df_invoice = pd.read_csv(CSV_FILES['invoice'])
        df_invoice_item = pd.read_csv(CSV_FILES['invoice_item'])
        print("[SUCCESS] Berhasil memuat data dari file CSV asli di folder Downloads.")
    except Exception as e:
        print(f"[WARNING] Gagal memuat CSV asli: {str(e)}")
        df_country, df_customer, df_product, df_invoice, df_invoice_item = generate_mock_data()

    # FORCE RENAME (Memaksa semua kolom disamakan namanya secara manual di memori Python)
    df_country.columns = ['country_id', 'Country']
    df_customer.columns = ['CustomerID', 'country_id']
    df_product.columns = ['StockCode', 'Description', 'UnitPrice_prod']
    df_invoice.columns = ['InvoiceNo', 'InvoiceDate', 'CustomerID']
    df_invoice_item.columns = ['item_id', 'InvoiceNo', 'StockCode', 'Quantity', 'UnitPrice']

    # === INJEKSI DATA "FACHRIE" LANGSUNG DI MEMORI PYTHON ===
    new_product = pd.DataFrame([['FACHRIE', 'FACHRIE EXCLUSIVE MUG', 12.50]], columns=['StockCode', 'Description', 'UnitPrice_prod'])
    df_product = pd.concat([df_product, new_product], ignore_index=True)

    new_item = pd.DataFrame([[99999, '536389', 'FACHRIE', 1, 12.50]], columns=['item_id', 'InvoiceNo', 'StockCode', 'Quantity', 'UnitPrice'])
    df_invoice_item = pd.concat([df_invoice_item, new_item], ignore_index=True)

    # Proses Penggabungan (Merge) Tabel
    df_lengkap = pd.merge(df_invoice_item, df_invoice, on='InvoiceNo', how='inner')
    df_lengkap = pd.merge(df_lengkap, df_product, on='StockCode', how='left')
    df_lengkap = pd.merge(df_lengkap, df_customer, on='CustomerID', how='left')
    df_lengkap = pd.merge(df_lengkap, df_country, on='country_id', how='left')

    # Menghapus kolom ID agar bersih sebelum ditampilkan
    kolom_yang_dibuang = ['item_id', 'country_id', 'UnitPrice_prod']
    df_lengkap = df_lengkap.drop(columns=kolom_yang_dibuang, errors='ignore')

    # Mengatur susunan kolom
    urutan_kolom = ['InvoiceNo', 'StockCode', 'Description', 'Quantity', 'InvoiceDate', 'UnitPrice', 'CustomerID', 'Country']
    df_lengkap = df_lengkap[urutan_kolom]
    
    return df_lengkap

# Memuat data sekali di awal saat server berjalan
df_global = load_and_normalize_data()

def get_filtered_df(country_filter=None, product_filter=None):
    """Memfilter dataframe global berdasarkan input filter."""
    df_temp = df_global.copy()
    if country_filter and country_filter != 'ALL':
        df_temp = df_temp[df_temp['Country'] == country_filter]
    if product_filter and product_filter != 'ALL':
        df_temp = df_temp[df_temp['StockCode'] == product_filter]
    return df_temp

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/metadata', methods=['GET'])
def get_metadata():
    """Mengembalikan daftar negara dan produk unik untuk opsi dropdown di frontend."""
    countries = sorted(df_global['Country'].dropna().unique().tolist())
    
    # Ambil produk unik, pasangkan StockCode dengan Description
    products_df = df_global[['StockCode', 'Description']].dropna().drop_duplicates(subset=['StockCode'])
    products = []
    for _, row in products_df.iterrows():
        products.append({
            'code': row['StockCode'],
            'name': f"{row['StockCode']} - {row['Description']}"
        })
    # Urutkan berdasarkan kode produk
    products = sorted(products, key=lambda x: x['code'])
    
    return jsonify({
        'countries': countries,
        'products': products
    })

@app.route('/api/summary', methods=['GET'])
def get_summary():
    """Mengembalikan ringkasan statistik data dengan dukungan filter."""
    country = request.args.get('country', 'ALL')
    product = request.args.get('product', 'ALL')
    
    df_filtered = get_filtered_df(country, product)
    
    total_rows = len(df_filtered)
    total_products = int(df_filtered['StockCode'].nunique())
    total_customers = int(df_filtered['CustomerID'].dropna().nunique())
    total_quantity = int(pd.to_numeric(df_filtered['Quantity'], errors='coerce').sum())
    
    # Rata-rata harga & kuantitas
    df_filtered['UnitPrice_num'] = pd.to_numeric(df_filtered['UnitPrice'], errors='coerce')
    df_filtered['Quantity_num'] = pd.to_numeric(df_filtered['Quantity'], errors='coerce')
    
    avg_price = float(df_filtered['UnitPrice_num'].mean()) if len(df_filtered) > 0 else 0.0
    avg_quantity = float(df_filtered['Quantity_num'].mean()) if len(df_filtered) > 0 else 0.0
    total_revenue = float((df_filtered['UnitPrice_num'] * df_filtered['Quantity_num']).sum())
    
    return jsonify({
        'total_rows': total_rows,
        'total_products': total_products,
        'total_customers': total_customers,
        'total_quantity': total_quantity,
        'avg_price': round(avg_price, 2),
        'avg_quantity': round(avg_quantity, 1),
        'total_revenue': round(total_revenue, 2)
    })

@app.route('/api/data', methods=['GET'])
def get_data():
    """Mengembalikan data tabel dengan paginasi, pencarian, dan filter."""
    page = int(request.args.get('page', 1))
    limit = int(request.args.get('limit', 10))
    search = request.args.get('search', '').strip().lower()
    country = request.args.get('country', 'ALL')
    product = request.args.get('product', 'ALL')
    
    df_temp = get_filtered_df(country, product)
    df_temp = df_temp.fillna('')
    
    # Filter pencarian
    if search:
        mask = (
            df_temp['InvoiceNo'].astype(str).str.lower().str.contains(search) |
            df_temp['StockCode'].astype(str).str.lower().str.contains(search) |
            df_temp['Description'].astype(str).str.lower().str.contains(search) |
            df_temp['Country'].astype(str).str.lower().str.contains(search) |
            df_temp['CustomerID'].astype(str).str.lower().str.contains(search)
        )
        df_temp = df_temp[mask]
        
    total_filtered = len(df_temp)
    
    # Paginasi
    start_idx = (page - 1) * limit
    end_idx = start_idx + limit
    df_paginated = df_temp.iloc[start_idx:end_idx].copy()
    
    # Format nilai desimal untuk UnitPrice agar rapi di tampilan
    df_paginated['UnitPrice'] = df_paginated['UnitPrice'].apply(
        lambda x: f"{float(x):.2f}" if x != '' else ''
    )
    
    # Konversi ke dict list
    data_list = df_paginated.to_dict(orient='records')
    
    # Tambahkan nomor baris otomatis (1-indexed berdasarkan urutan asli)
    for idx, item in enumerate(data_list):
        item['No'] = start_idx + idx + 1
        
    return jsonify({
        'data': data_list,
        'total': total_filtered,
        'page': page,
        'limit': limit,
        'pages': int(np.ceil(total_filtered / limit))
    })

@app.route('/api/analytics', methods=['GET'])
def get_analytics():
    """Mengembalikan data analisis statistik mirip visualisasi Kaggle dengan filter."""
    country = request.args.get('country', 'ALL')
    product = request.args.get('product', 'ALL')
    
    df_temp = get_filtered_df(country, product)
    
    # 1. Distribusi Kolom (misal: Transaksi per Negara / Produk)
    # Jika memfilter negara tertentu, tampilkan distribusi produk top.
    if country != 'ALL' and country != '':
        dist_col = 'Description'
        label_limit = 10
    else:
        dist_col = 'Country'
        label_limit = 15
        
    counts = df_temp[dist_col].value_counts().head(label_limit)
    dist_data = {
        'labels': list(counts.index),
        'values': [int(v) for v in counts.values]
    }
    
    # 2. Matriks Korelasi (Quantity vs UnitPrice)
    df_temp['Quantity_num'] = pd.to_numeric(df_temp['Quantity'], errors='coerce')
    df_temp['UnitPrice_num'] = pd.to_numeric(df_temp['UnitPrice'], errors='coerce')
    
    df_corr = df_temp[['Quantity_num', 'UnitPrice_num']].dropna()
    
    if len(df_corr) >= 2:
        corr_matrix = df_corr.corr().values.tolist()
    else:
        corr_matrix = [[1.0, 0.0], [0.0, 1.0]]
        
    correlation_data = {
        'labels': ['Quantity', 'UnitPrice'],
        'matrix': [[round(val, 4) if not np.isnan(val) else 0.0 for val in row] for row in corr_matrix]
    }
    
    # 3. Scatter Plot Data
    df_scatter = df_temp[['Quantity_num', 'UnitPrice_num', 'Description']].dropna()
    if len(df_scatter) > 500:
        df_scatter = df_scatter.sample(n=500, random_state=42)
        
    scatter_points = []
    for _, row in df_scatter.iterrows():
        scatter_points.append({
            'x': float(row['Quantity_num']),
            'y': float(row['UnitPrice_num']),
            'label': str(row['Description'])
        })
        
    return jsonify({
        'distribution': dist_data,
        'correlation': correlation_data,
        'scatter': scatter_points,
        'filtered_by': {
            'country': country,
            'product': product
        }
    })

@app.route('/api/forecast', methods=['GET'])
def get_forecast():
    """Menjalankan model Linear Regression berdasarkan filter."""
    future_days = int(request.args.get('future_days', 5))
    country = request.args.get('country', 'ALL')
    product = request.args.get('product', 'ALL')
    
    # Ambil data terfilter untuk melatih model
    df_temp = get_filtered_df(country, product)
    df_temp['Quantity_num'] = pd.to_numeric(df_temp['Quantity'], errors='coerce')
    
    # Mengelompokkan berdasarkan InvoiceNo
    sales_trend = df_temp.groupby('InvoiceNo')['Quantity_num'].sum().reset_index()
    sales_trend.columns = ['InvoiceNo', 'Quantity']
    
    # Pengamanan jika data terfilter terlalu sedikit
    if len(sales_trend) < 3:
        # Jika data kurang dari 3, nyatakan data tidak mencukupi untuk prediksi (jujur secara akademis)
        y_hist_actual = sales_trend['Quantity'].values if len(sales_trend) > 0 else []
        X_hist_actual = np.array(range(1, len(y_hist_actual) + 1)).reshape(-1, 1)
        history_points = [{'x': int(x[0]), 'y': float(y)} for x, y in zip(X_hist_actual, y_hist_actual)]
        
        return jsonify({
            'history': history_points,
            'forecast': [],
            'prediction_table': [],
            'avg_prediction': 0,
            'no_data': True,
            'equation': {
                'slope': 0.0,
                'intercept': 0.0
            }
        })
        
    sales_trend_fit = sales_trend.copy()
    
    # A. Mempersiapkan Data Histori
    X_hist = np.array(range(1, len(sales_trend_fit) + 1)).reshape(-1, 1)
    y_hist = sales_trend_fit['Quantity'].values
    
    # B. Melatih Model Linear Regression
    model_trend = LinearRegression()
    model_trend.fit(X_hist, y_hist)
    
    # C. Meramal Transaksi Masa Depan
    start_idx = len(sales_trend) + 1
    X_future = np.array(range(start_idx, start_idx + future_days)).reshape(-1, 1)
    y_future = model_trend.predict(X_future)
        
    # Ambil data poin histori riil untuk ditampilkan di grafik
    history_points = [{'x': int(x[0]), 'y': float(y)} for x, y in zip(X_hist, y_hist)]
    forecast_points = [{'x': int(x[0]), 'y': float(y)} for x, y in zip(X_future, y_future)]
    
    # D. Memformat Data untuk Tabel Prediksi
    prediction_table = []
    for x, y in zip(X_future, y_future):
        val = int(np.round(y)) if y >= 0 else 0
        prediction_table.append({
            'period': int(x[0]),
            'estimate': val
        })
        
    # Hitung rata-rata hasil prediksi untuk kotak hasil besar
    avg_prediction = int(np.mean([p['estimate'] for p in prediction_table])) if len(prediction_table) > 0 else 0
        
    return jsonify({
        'history': history_points,
        'forecast': forecast_points,
        'prediction_table': prediction_table,
        'avg_prediction': avg_prediction,
        'no_data': False,
        'equation': {
            'slope': float(model_trend.coef_[0]),
            'intercept': float(model_trend.intercept_)
        }
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)
