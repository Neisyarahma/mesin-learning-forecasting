// Global Variables for Charts
let distributionChart = null;
let scatterChart = null;
let forecastChart = null;

// Table Pagination & Search State
let currentPage = 1;
let totalPages = 1;
let currentSearch = '';
const itemsPerPage = 10;

// Debounce Timer for Search
let searchDebounceTimer;

// DOM Elements - Navigation & Theme
const themeCheckbox = document.getElementById('theme-checkbox');
const tabButtons = document.querySelectorAll('.tab-nav-item');
const tabContents = document.querySelectorAll('.tab-content');

// DOM Elements - Sidebar Filters
const filterCountry = document.getElementById('filter-country');
const filterProduct = document.getElementById('filter-product');
const forecastSlider = document.getElementById('forecast-slider');
const sliderValue = document.getElementById('slider-value');
const priceSlider = document.getElementById('price-slider');
const priceSliderValue = document.getElementById('price-slider-value');
const btnRunAnalysis = document.getElementById('btn-run-analysis');
const specListSummary = document.getElementById('spec-list-summary');

// DOM Elements - Stats
const statTotalRows = document.getElementById('stat-total-rows');
const statAvgPrice = document.getElementById('stat-avg-price');
const statAvgQty = document.getElementById('stat-avg-qty');
const statTotalRevenue = document.getElementById('stat-total-revenue');

// DOM Elements - Table
const tableBody = document.getElementById('table-body');
const tableSearch = document.getElementById('table-search');
const btnPrevPage = document.getElementById('btn-prev-page');
const btnNextPage = document.getElementById('btn-next-page');
const currentPageElem = document.getElementById('current-page');
const totalPagesElem = document.getElementById('total-pages');
const paginatedStart = document.getElementById('paginated-start');
const paginatedEnd = document.getElementById('paginated-end');
const paginatedTotal = document.getElementById('paginated-total');

// DOM Elements - ML Forecast Tab
const predictionTitleText = document.getElementById('prediction-title-text');
const predictionSubtitleText = document.getElementById('prediction-subtitle-text');
const predictionTableBody = document.getElementById('prediction-table-body');
const modelEquation = document.getElementById('model-equation');

// Theme Colors Configuration for Chart.js
const chartThemes = {
    dark: {
        text: '#9ca3af',
        grid: 'rgba(255, 255, 255, 0.08)',
        historyColor: '#3b82f6',
        forecastColor: '#ef4444',
        accentColor: '#ef4444',
        tooltipBg: '#111827',
        tooltipText: '#ffffff'
    },
    light: {
        text: '#6b7280',
        grid: 'rgba(0, 0, 0, 0.06)',
        historyColor: '#2563eb',
        forecastColor: '#dc2626',
        accentColor: '#dc2626',
        tooltipBg: '#ffffff',
        tooltipText: '#111827'
    }
};

function getActiveTheme() {
    return document.body.classList.contains('light-theme') ? 'light' : 'dark';
}

/* ==========================================================================
   1. INITIALIZATION & EVENT LISTENERS
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
    // 1. Tab Navigation
    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.getAttribute('data-tab');
            switchTab(tabId);
        });
    });

    // 2. Theme Toggle
    themeCheckbox.addEventListener('change', (e) => {
        if (e.target.checked) {
            document.body.classList.remove('light-theme');
            document.body.classList.add('dark-theme');
            document.querySelector('.theme-label').innerHTML = '<i class="fa-solid fa-moon"></i> Dark Mode';
        } else {
            document.body.classList.remove('dark-theme');
            document.body.classList.add('light-theme');
            document.querySelector('.theme-label').innerHTML = '<i class="fa-solid fa-sun"></i> Light Mode';
        }
        updateChartsTheme();
    });

    // 3. Slider Live Updates (Hanya visual badge)
    forecastSlider.addEventListener('input', (e) => {
        sliderValue.textContent = `${e.target.value} Transaksi`;
    });

    // 4. Button Run Analysis (Trigger utama untuk kalkulasi ML)
    btnRunAnalysis.addEventListener('click', () => {
        // Efek animasi klik pada tombol
        btnRunAnalysis.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Memproses AI...';
        btnRunAnalysis.disabled = true;
        
        // Jalankan semua pengambilan data
        Promise.all([
            fetchSummaryStats(),
            fetchTableData(),
            fetchAnalyticsData(),
            fetchForecastingData()
        ]).then(() => {
            // Kembalikan tombol seperti semula setelah selesai
            btnRunAnalysis.innerHTML = '<i class="fa-solid fa-fire animate-pulse-icon"></i> Jalankan Analisis AI';
            btnRunAnalysis.disabled = false;
            updateSpecSummaryUI();
        }).catch(err => {
            console.error(err);
            btnRunAnalysis.innerHTML = '<i class="fa-solid fa-fire animate-pulse-icon"></i> Jalankan Analisis AI';
            btnRunAnalysis.disabled = false;
        });
    });

    // 5. Table Search (Real-time dengan debounce)
    tableSearch.addEventListener('input', (e) => {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => {
            currentSearch = e.target.value;
            currentPage = 1;
            fetchTableData();
        }, 400);
    });

    // 6. Table Pagination
    btnPrevPage.addEventListener('click', () => {
        if (currentPage > 1) {
            currentPage--;
            fetchTableData();
        }
    });

    btnNextPage.addEventListener('click', () => {
        if (currentPage < totalPages) {
            currentPage++;
            fetchTableData();
        }
    });

    // 7. Load Metadata & Initial Data
    fetchMetadata().then(() => {
        // Setelah dropdown terisi, jalankan analisis pertama kali
        btnRunAnalysis.click();
    });
});

// Switch Tab Panel
function switchTab(tabId) {
    tabButtons.forEach(btn => {
        if (btn.getAttribute('data-tab') === tabId) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    tabContents.forEach(content => {
        if (content.id === `tab-${tabId}`) {
            content.classList.add('active');
        } else {
            content.classList.remove('active');
        }
    });
}

// Update UI List Spesifikasi yang Anda Kirimkan
function updateSpecSummaryUI() {
    const selectedCountryText = filterCountry.options[filterCountry.selectedIndex].text;
    const selectedProductText = filterProduct.options[filterProduct.selectedIndex].text;
    const selectedForecast = forecastSlider.value;
    
    specListSummary.innerHTML = `
        <li><i class="fa-solid fa-chevron-right"></i> Negara Terpilih: <strong>${selectedCountryText}</strong></li>
        <li><i class="fa-solid fa-chevron-right"></i> Katalog Produk: <strong>${selectedProductText}</strong></li>
        <li><i class="fa-solid fa-chevron-right"></i> Waktu Ramalan: <strong>${selectedForecast} Transaksi Ke Depan</strong></li>
    `;
}

/* ==========================================================================
   2. API CALLS & DATA RENDERING
   ========================================================================== */

// Fetch metadata untuk mengisi opsi dropdown Negara & Produk di awal
async function fetchMetadata() {
    try {
        const res = await fetch('/api/metadata');
        const data = await res.json();
        
        // Isi dropdown negara
        data.countries.forEach(country => {
            const opt = document.createElement('option');
            opt.value = country;
            opt.textContent = country;
            filterCountry.appendChild(opt);
        });

        // Isi dropdown produk
        data.products.forEach(prod => {
            const opt = document.createElement('option');
            opt.value = prod.code;
            opt.textContent = prod.name;
            filterProduct.appendChild(opt);
        });
    } catch (err) {
        console.error('Error fetching metadata:', err);
    }
}

// Fetch Summary Stats
async function fetchSummaryStats() {
    const country = filterCountry.value;
    const product = filterProduct.value;
    
    try {
        const res = await fetch(`/api/summary?country=${country}&product=${product}`);
        const data = await res.json();
        
        statTotalRows.textContent = `${data.total_rows.toLocaleString('id-ID')} Baris`;
        statAvgPrice.textContent = `$${data.avg_price.toFixed(2)}`;
        statAvgQty.textContent = `${data.avg_quantity.toFixed(1)} Pcs`;
        statTotalRevenue.textContent = `$${data.total_revenue.toLocaleString('id-ID', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    } catch (err) {
        console.error('Error fetching summary:', err);
    }
}

// Fetch Table Data (Relasional Database)
async function fetchTableData() {
    const country = filterCountry.value;
    const product = filterProduct.value;
    
    tableBody.innerHTML = `
        <tr>
            <td colspan="9" class="text-center py-8">
                <i class="fa-solid fa-spinner fa-spin text-2xl mb-2"></i>
                <p>Memuat database...</p>
            </td>
        </tr>
    `;

    try {
        const res = await fetch(`/api/data?page=${currentPage}&limit=${itemsPerPage}&search=${encodeURIComponent(currentSearch)}&country=${country}&product=${product}`);
        const data = await res.json();
        
        totalPages = data.pages;
        currentPage = data.page;
        
        if (data.data.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="9" class="text-center py-8 text-muted">
                        Tidak ada data yang ditemukan di database.
                    </td>
                </tr>
            `;
        } else {
            let html = '';
            data.data.forEach(row => {
                const isFachrie = row.StockCode === 'FACHRIE';
                const highlightClass = isFachrie ? 'style="background-color: rgba(239, 68, 68, 0.15); font-weight: 600;"' : '';
                
                html += `
                    <tr ${highlightClass}>
                        <td>${row.No}</td>
                        <td>${row.InvoiceNo}</td>
                        <td>
                            ${isFachrie ? '<span class="badge-red" style="margin-right: 5px; font-size:0.65rem;">INJECTED</span>' : ''}
                            <code>${row.StockCode}</code>
                        </td>
                        <td>${row.Description || '-'}</td>
                        <td class="text-right">${row.Quantity}</td>
                        <td>${row.InvoiceDate}</td>
                        <td class="text-right">$${row.UnitPrice}</td>
                        <td class="text-right">${row.CustomerID || '-'}</td>
                        <td>${row.Country || '-'}</td>
                    </tr>
                `;
            });
            tableBody.innerHTML = html;
        }

        currentPageElem.textContent = currentPage;
        totalPagesElem.textContent = totalPages || 1;
        
        const startIdx = data.total === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
        const endIdx = Math.min(currentPage * itemsPerPage, data.total);
        
        paginatedStart.textContent = startIdx;
        paginatedEnd.textContent = endIdx;
        paginatedTotal.textContent = data.total;

        btnPrevPage.disabled = currentPage <= 1;
        btnNextPage.disabled = currentPage >= totalPages || totalPages === 0;
    } catch (err) {
        console.error('Error fetching table data:', err);
        tableBody.innerHTML = `
            <tr>
                <td colspan="9" class="text-center py-8 text-red-500">
                    Gagal memuat data dari database.
                </td>
            </tr>
        `;
    }
}

// Fetch Kaggle Analytics (EDA)
async function fetchAnalyticsData() {
    const country = filterCountry.value;
    const product = filterProduct.value;
    
    try {
        const res = await fetch(`/api/analytics?country=${country}&product=${product}`);
        const data = await res.json();
        
        renderDistributionChart(data.distribution);
        renderCorrelationMatrix(data.correlation);
        renderScatterChart(data.scatter);
    } catch (err) {
        console.error('Error fetching analytics:', err);
    }
}

// Fetch ML Forecasting
async function fetchForecastingData() {
    const country = filterCountry.value;
    const product = filterProduct.value;
    const futureDays = forecastSlider.value;
    
    try {
        const res = await fetch(`/api/forecast?future_days=${futureDays}&country=${country}&product=${product}`);
        const data = await res.json();
        
        // 1. Update Kotak Hasil Besar Hijau (MSRP Style) atau Tampilkan Peringatan Data Kosong
        if (data.no_data) {
            predictionTitleText.innerHTML = `<span style="color: #ef4444;"><i class="fa-solid fa-triangle-exclamation"></i> Data Tidak Mencukupi untuk Peramalan</span>`;
            predictionSubtitleText.innerHTML = `
                Analisis Algoritma: Tidak ada riwayat transaksi yang cukup (minimal 3 transaksi) untuk melatih model Machine Learning pada kombinasi negara dan produk terpilih ini.
            `;
            
            // Ubah warna kotak hasil menjadi merah transparan
            document.querySelector('.prediction-result-box').style.backgroundColor = 'rgba(239, 68, 68, 0.08)';
            document.querySelector('.prediction-result-box').style.borderColor = 'rgba(239, 68, 68, 0.2)';
            document.querySelector('.result-icon-container').style.backgroundColor = '#ef4444';
            document.querySelector('.result-icon-container').innerHTML = '<i class="fa-solid fa-circle-xmark"></i>';
            
            modelEquation.innerHTML = `y = 0x + 0 (Data Kosong)`;
            predictionTableBody.innerHTML = `<tr><td colspan="2" class="text-center text-muted py-4">Data tidak mencukupi</td></tr>`;
        } else {
            const avgPred = data.avg_prediction;
            predictionTitleText.innerHTML = `Rekomendasi Rata-rata Kuantitas Penjualan: <span style="font-weight:800; font-size:1.45rem;">${avgPred.toLocaleString('id-ID')} Pcs</span>`;
            predictionSubtitleText.innerHTML = `
                Analisis Algoritma: Kuantitas ini direkomendasikan berdasarkan mesin <em>Linear Regression</em> 
                yang telah mempelajari tren dari <strong>${data.history.length}</strong> transaksi historis. 
                Memprakirakan tren penjualan untuk <strong>${futureDays}</strong> transaksi mendatang.
            `;
            
            // Kembalikan warna kotak hasil menjadi hijau
            document.querySelector('.prediction-result-box').style.backgroundColor = 'var(--accent-green-bg)';
            document.querySelector('.prediction-result-box').style.borderColor = 'var(--accent-green-border)';
            document.querySelector('.result-icon-container').style.backgroundColor = 'var(--accent-green)';
            document.querySelector('.result-icon-container').innerHTML = '<i class="fa-solid fa-circle-check"></i>';
            
            // 2. Update Persamaan Model
            const slope = data.equation.slope;
            const intercept = data.equation.intercept;
            const sign = intercept >= 0 ? '+' : '-';
            const absIntercept = Math.abs(intercept);
            modelEquation.innerHTML = `y = <strong>${slope.toFixed(4)}</strong>x ${sign} <strong>${absIntercept.toFixed(2)}</strong>`;

            // 3. Update Tabel Hasil Prediksi
            let tableHtml = '';
            data.prediction_table.forEach(row => {
                tableHtml += `
                    <tr>
                        <td>Transaksi ke-${row.period}</td>
                        <td><strong>${row.estimate.toLocaleString('id-ID')} Pcs</strong></td>
                    </tr>
                `;
            });
            predictionTableBody.innerHTML = tableHtml;
        }

        // 4. Render Line Chart (History vs Future)
        renderForecastChart(data.history, data.forecast);
    } catch (err) {
        console.error('Error fetching forecast:', err);
    }
}

/* ==========================================================================
   3. CHART.JS RENDERING FUNCTIONS
   ========================================================================== */

// 1. Column Distribution
function renderDistributionChart(distData) {
    const ctx = document.getElementById('chart-distribution').getContext('2d');
    const theme = chartThemes[getActiveTheme()];

    if (distributionChart) {
        distributionChart.destroy();
    }

    distributionChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: distData.labels,
            datasets: [{
                label: 'Jumlah Transaksi',
                data: distData.values,
                backgroundColor: theme.accentColor,
                borderColor: theme.accentColor,
                borderWidth: 1,
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: theme.tooltipBg,
                    titleColor: theme.tooltipText,
                    bodyColor: theme.tooltipText
                }
            },
            scales: {
                x: {
                    grid: { color: theme.grid },
                    ticks: { 
                        color: theme.text,
                        font: { size: 10 }
                    }
                },
                y: {
                    grid: { color: theme.grid },
                    ticks: { color: theme.text }
                }
            }
        }
    });
}

// 2. Correlation Matrix Heatmap (Custom HTML/CSS)
function renderCorrelationMatrix(corrData) {
    const matrixContainer = document.getElementById('correlation-matrix');
    matrixContainer.innerHTML = ''; 
    
    const labels = corrData.labels;
    const matrix = corrData.matrix;

    // Header kosong
    const emptyHeader = document.createElement('div');
    emptyHeader.className = 'matrix-cell-empty';
    matrixContainer.appendChild(emptyHeader);

    labels.forEach(label => {
        const header = document.createElement('div');
        header.className = 'matrix-cell matrix-label-top';
        header.textContent = label;
        matrixContainer.appendChild(header);
    });

    for (let i = 0; i < labels.length; i++) {
        // Label kiri
        const leftLabel = document.createElement('div');
        leftLabel.className = 'matrix-cell matrix-label-left';
        leftLabel.textContent = labels[i];
        matrixContainer.appendChild(leftLabel);

        // Sel matriks
        for (let j = 0; j < labels.length; j++) {
            const val = matrix[i][j];
            const cell = document.createElement('div');
            cell.className = 'matrix-cell';
            
            let bg = '';
            if (val > 0.01) {
                bg = `rgba(59, 130, 246, ${val})`; // Biru untuk positif
            } else if (val < -0.01) {
                bg = `rgba(239, 68, 68, ${Math.abs(val)})`; // Merah untuk negatif
            } else {
                bg = 'rgba(255, 255, 255, 0.05)';
            }
            
            cell.style.backgroundColor = bg;
            cell.innerHTML = `<span class="matrix-value">${val.toFixed(3)}</span>`;
            matrixContainer.appendChild(cell);
        }
    }
}

// 3. Scatter Plot
function renderScatterChart(scatterPoints) {
    const ctx = document.getElementById('chart-scatter').getContext('2d');
    const theme = chartThemes[getActiveTheme()];

    if (scatterChart) {
        scatterChart.destroy();
    }

    scatterChart = new Chart(ctx, {
        type: 'scatter',
        data: {
            datasets: [{
                label: 'Transaksi',
                data: scatterPoints,
                backgroundColor: 'rgba(59, 130, 246, 0.6)',
                borderColor: 'rgba(59, 130, 246, 1)',
                borderWidth: 1,
                pointRadius: 5,
                pointHoverRadius: 7
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: theme.tooltipBg,
                    titleColor: theme.tooltipText,
                    bodyColor: theme.tooltipText,
                    callbacks: {
                        label: function(context) {
                            const p = context.raw;
                            return [
                                `Produk: ${p.label}`,
                                `Kuantitas: ${p.x} Pcs`,
                                `Harga: $${p.y.toFixed(2)}`
                            ];
                        }
                    }
                }
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: 'Total Kuantitas Barang (Pcs)',
                        color: theme.text,
                        font: { family: 'Outfit', size: 11, weight: 'bold' }
                    },
                    grid: { color: theme.grid },
                    ticks: { color: theme.text }
                },
                y: {
                    title: {
                        display: true,
                        text: 'Harga Satuan ($)',
                        color: theme.text,
                        font: { family: 'Outfit', size: 11, weight: 'bold' }
                    },
                    grid: { color: theme.grid },
                    ticks: { color: theme.text }
                }
            }
        }
    });
}

// 4. ML Forecasting Line Chart
function renderForecastChart(history, forecast) {
    const ctx = document.getElementById('chart-ml-forecast').getContext('2d');
    const theme = chartThemes[getActiveTheme()];

    if (forecastChart) {
        forecastChart.destroy();
    }

    // Sambungkan titik histori terakhir ke prediksi agar garis menyambung kontinu
    const connectedForecast = history.length > 0 ? [history[history.length - 1], ...forecast] : forecast;

    forecastChart = new Chart(ctx, {
        type: 'line',
        data: {
            datasets: [
                {
                    label: 'Data Histori Asli phpMyAdmin',
                    data: history,
                    borderColor: theme.historyColor,
                    backgroundColor: 'rgba(59, 130, 246, 0.05)',
                    borderWidth: 3,
                    pointBackgroundColor: theme.historyColor,
                    pointBorderColor: '#ffffff',
                    pointBorderWidth: 1.5,
                    pointRadius: 4,
                    tension: 0.15,
                    fill: true
                },
                {
                    label: 'Prediksi AI Masa Depan',
                    data: connectedForecast,
                    borderColor: theme.forecastColor,
                    backgroundColor: 'transparent',
                    borderWidth: 3,
                    borderDash: [5, 5],
                    pointBackgroundColor: theme.forecastColor,
                    pointBorderColor: '#ffffff',
                    pointBorderWidth: 1.5,
                    pointRadius: 4,
                    tension: 0.15
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: theme.tooltipBg,
                    titleColor: theme.tooltipText,
                    bodyColor: theme.tooltipText,
                    callbacks: {
                        title: function(context) {
                            const index = context[0].raw.x;
                            const isPrediction = context[0].datasetIndex === 1 && (history.length === 0 || index > history[history.length - 1].x);
                            return isPrediction ? `Prediksi Transaksi ke-${index}` : `Histori Transaksi ke-${index}`;
                        },
                        label: function(context) {
                            return `Kuantitas: ${Math.round(context.raw.y)} Pcs`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    type: 'linear',
                    title: {
                        display: true,
                        text: 'Urutan Transaksi (Waktu)',
                        color: theme.text,
                        font: { family: 'Outfit', size: 11, weight: 'bold' }
                    },
                    grid: { color: theme.grid },
                    ticks: { 
                        color: theme.text,
                        stepSize: 1
                    }
                },
                y: {
                    title: {
                        display: true,
                        text: 'Total Kuantitas Barang (Pcs)',
                        color: theme.text,
                        font: { family: 'Outfit', size: 11, weight: 'bold' }
                    },
                    grid: { color: theme.grid },
                    ticks: { color: theme.text }
                }
            }
        }
    });
}

// Update themes on Toggle
function updateChartsTheme() {
    const activeTheme = getActiveTheme();
    const theme = chartThemes[activeTheme];

    if (distributionChart) {
        distributionChart.options.plugins.tooltip.backgroundColor = theme.tooltipBg;
        distributionChart.options.plugins.tooltip.titleColor = theme.tooltipText;
        distributionChart.options.plugins.tooltip.bodyColor = theme.tooltipText;
        distributionChart.options.scales.x.grid.color = theme.grid;
        distributionChart.options.scales.x.ticks.color = theme.text;
        distributionChart.options.scales.y.grid.color = theme.grid;
        distributionChart.options.scales.y.ticks.color = theme.text;
        distributionChart.data.datasets[0].backgroundColor = theme.accentColor;
        distributionChart.data.datasets[0].borderColor = theme.accentColor;
        distributionChart.update();
    }

    if (scatterChart) {
        scatterChart.options.plugins.tooltip.backgroundColor = theme.tooltipBg;
        scatterChart.options.plugins.tooltip.titleColor = theme.tooltipText;
        scatterChart.options.plugins.tooltip.bodyColor = theme.tooltipText;
        scatterChart.options.scales.x.grid.color = theme.grid;
        scatterChart.options.scales.x.ticks.color = theme.text;
        scatterChart.options.scales.x.title.color = theme.text;
        scatterChart.options.scales.y.grid.color = theme.grid;
        scatterChart.options.scales.y.ticks.color = theme.text;
        scatterChart.options.scales.y.title.color = theme.text;
        scatterChart.update();
    }

    if (forecastChart) {
        forecastChart.options.plugins.tooltip.backgroundColor = theme.tooltipBg;
        forecastChart.options.plugins.tooltip.titleColor = theme.tooltipText;
        forecastChart.options.plugins.tooltip.bodyColor = theme.tooltipText;
        forecastChart.options.scales.x.grid.color = theme.grid;
        forecastChart.options.scales.x.ticks.color = theme.text;
        forecastChart.options.scales.x.title.color = theme.text;
        forecastChart.options.scales.y.grid.color = theme.grid;
        forecastChart.options.scales.y.ticks.color = theme.text;
        forecastChart.options.scales.y.title.color = theme.text;
        
        forecastChart.data.datasets[0].borderColor = theme.historyColor;
        forecastChart.data.datasets[0].pointBackgroundColor = theme.historyColor;
        forecastChart.data.datasets[1].borderColor = theme.forecastColor;
        forecastChart.data.datasets[1].pointBackgroundColor = theme.forecastColor;
        forecastChart.update();
    }
}
