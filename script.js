// 全局变量
let currentUser = null;
let chartInstance = null;
let currentData = null;
let realData = {};
let chartType = 'line';
let countdownTimer = null;

// DOM元素缓存
const elements = {};

// 初始化函数
document.addEventListener('DOMContentLoaded', init);

async function init() {
    // 缓存DOM元素
    cacheElements();
    
    // 检查登录状态
    checkAuth();
    
    // 初始化事件监听器
    setupEventListeners();
    
    // 设置图例滚动监听
    setupLegendScrollListener();
    
    // 初始化UI组件
    initializeUI();
    
    // 预加载数据
    await preloadData();
}

// DOM元素缓存
function cacheElements() {
    const ids = [
        'authModal', 'loginTab', 'registerTab', 'loginForm', 'registerForm',
        'logoutBtn', 'showLoginBtn', 'loginNavBtn', 'userProfile', 'loginStatusText',
        'gasTypeSelect', 'gasSelect', 'loadDataBtn', 'downloadCSV',
        'chartTitle', 'dataTable', 'startYear', 'endYear', 'noDataMessage',
        'tableSearch', 'currentRegion', 'currentGas', 'userName', 'dataCount',
        'tableRows', 'tableYears', 'tableUpdate'
    ];
    
    ids.forEach(id => {
        elements[id] = document.getElementById(id);
    });
    
    // 缓存关闭按钮
    elements.closeModal = document.querySelector('.close');
}

// 检查认证状态
function checkAuth() {
    const savedUser = localStorage.getItem('fgasUser');
    if (savedUser) {
        try {
            currentUser = JSON.parse(savedUser);
            updateAuthUI(true);
        } catch (e) {
            console.error('用户数据解析失败:', e);
            updateAuthUI(false);
        }
    } else {
        updateAuthUI(false);
    }
}

// 更新认证UI
function updateAuthUI(isLoggedIn) {
    const authStatus = document.getElementById('authStatus');
    const loginStatusText = document.getElementById('loginStatusText');
    const userProfile = document.getElementById('userProfile');
    const loginNavBtn = document.getElementById('loginNavBtn');
    const downloadButtons = document.querySelectorAll('.btn-export');
    
    if (isLoggedIn && currentUser) {
        // 用户已登录
        if (authStatus) {
            const statusIcon = authStatus.querySelector('i');
            statusIcon.className = 'fas fa-user-check';
        }
        if (loginStatusText) {
            loginStatusText.textContent = `已登录: ${currentUser.name}`;
        }
        if (userProfile) {
            userProfile.style.display = 'flex';
            document.getElementById('userName').textContent = currentUser.name;
            document.querySelector('.user-role').textContent = currentUser.role || '研究员';
        }
        if (loginNavBtn) {
            loginNavBtn.style.display = 'none';
        }
        
        // 启用下载按钮
        downloadButtons.forEach(btn => {
            btn.disabled = false;
            btn.classList.remove('disabled');
        });
    } else {
        // 用户未登录
        if (authStatus) {
            const statusIcon = authStatus.querySelector('i');
            statusIcon.className = 'fas fa-user';
        }
        if (loginStatusText) {
            loginStatusText.textContent = '未登录';
        }
        if (userProfile) {
            userProfile.style.display = 'none';
        }
        if (loginNavBtn) {
            loginNavBtn.style.display = 'flex';
        }
        
        // 禁用下载按钮
        downloadButtons.forEach(btn => {
            btn.disabled = true;
            btn.classList.add('disabled');
        });
    }
}

// 初始化UI组件
function initializeUI() {
    // 初始化年份选择器
    const currentYear = new Date().getFullYear();
    elements.startYear.max = currentYear - 1;
    elements.endYear.max = currentYear;
    elements.endYear.value = currentYear;
    elements.startYear.value = currentYear - 23;
}

// 设置密码切换功能
function setupPasswordToggle() {
    document.querySelectorAll('.toggle-password').forEach(btn => {
        btn.addEventListener('click', function() {
            const input = this.closest('.password-input').querySelector('input');
            const icon = this.querySelector('i');
            
            if (input.type === 'password') {
                input.type = 'text';
                icon.className = 'fas fa-eye-slash';
            } else {
                input.type = 'password';
                icon.className = 'fas fa-eye';
            }
        });
    });
}

// 事件监听器设置
function setupEventListeners() {
    // 认证相关
    elements.showLoginBtn?.addEventListener('click', showAuthModal);
    elements.loginNavBtn?.addEventListener('click', showAuthModal);
    elements.closeModal?.addEventListener('click', hideAuthModal);
    elements.loginTab?.addEventListener('click', () => switchAuthTab('login'));
    elements.registerTab?.addEventListener('click', () => switchAuthTab('register'));
    elements.loginForm?.addEventListener('submit', handleLogin);
    elements.registerForm?.addEventListener('submit', handleRegister);
    elements.logoutBtn?.addEventListener('click', handleLogout);
    
    // 点击模态框外部关闭
    elements.authModal?.addEventListener('click', function(e) {
        if (e.target === this) {
            hideAuthModal();
        }
    });
    
    // 数据查询
    elements.gasTypeSelect?.addEventListener('change', updateGasOptions);
    elements.loadDataBtn?.addEventListener('click', loadData);
    
    // 区域选择
    document.querySelectorAll('.region-option').forEach(option => {
        option.addEventListener('click', handleRegionSelect);
    });
    
    // 图表类型切换
    document.querySelectorAll('.chart-type-btn').forEach(btn => {
        btn.addEventListener('click', handleChartTypeChange);
    });
    
    // 数据下载 - 添加权限检查
    elements.downloadCSV?.addEventListener('click', () => checkAuthBeforeDownload('csv'));
    document.getElementById('exportChart')?.addEventListener('click', checkAuthBeforeDownloadChart);
    
    // 表格搜索
    elements.tableSearch?.addEventListener('input', filterTable);
    
    // 设置密码切换
    setupPasswordToggle();
}

// 预加载数据
async function preloadData() {
    try {
        const files = [
            { path: 'data/HFC_134a.json', gas: 'HFC-134a', type: 'HFC' },
            { path: 'data/HFC_143a.json', gas: 'HFC-143a', type: 'HFC' },
            { path: 'data/HCFC_22.json', gas: 'HCFC-22', type: 'HCFC' },
            { path: 'data/HCFC_141b.json', gas: 'HCFC-141b', type: 'HCFC' },
            { path: 'data/HCFC_142b.json', gas: 'HCFC-142b', type: 'HCFC' }
        ];
        
        const loadPromises = files.map(async file => {
            try {
                const response = await fetch(file.path);
                if (response.ok) {
                    const data = await response.json();
                    realData[file.gas] = { data, type: file.type };
                    return { success: true, gas: file.gas };
                }
                return { success: false, gas: file.gas };
            } catch (error) {
                console.warn(`加载 ${file.gas} 失败:`, error);
                return { success: false, gas: file.gas };
            }
        });
        
        const results = await Promise.allSettled(loadPromises);
        const loadedGases = results.filter(r => r.value?.success).map(r => r.value.gas);
        
        // 更新气体选项
        updateGasOptionsWithRealData();
        
        console.log(`成功加载 ${loadedGases.length} 个数据文件`);
    } catch (error) {
        console.error('数据预加载失败:', error);
    }
}

// 更新气体选项
function updateGasOptionsWithRealData() {
    const gasTypes = { CFC: [], HCFC: [], HFC: [] };
    
    Object.entries(realData).forEach(([gas, info]) => {
        if (gasTypes[info.type]) {
            gasTypes[info.type].push(gas);
        }
    });
    
    // 更新全局选项
    window.gasOptions = gasTypes;
    updateGasOptions();
}

// 更新气体选择下拉框
function updateGasOptions() {
    const gasType = elements.gasTypeSelect?.value || 'all';
    const gases = gasType === 'all' ? getAllGases() : (window.gasOptions[gasType] || []);
    
    const gasSelect = elements.gasSelect;
    if (!gasSelect) return;
    
    gasSelect.innerHTML = '<option value="all">全部物质</option>';
    
    gases.forEach(gas => {
        const option = document.createElement('option');
        option.value = gas;
        option.textContent = gas;
        gasSelect.appendChild(option);
    });
}

// 获取所有气体
function getAllGases() {
    const allGases = [];
    Object.values(window.gasOptions || {}).forEach(list => {
        allGases.push(...list);
    });
    return allGases;
}

// 区域选择处理
function handleRegionSelect(e) {
    const option = e.currentTarget;
    const region = option.dataset.region;
    
    // 移除其他选项的激活状态
    document.querySelectorAll('.region-option').forEach(opt => {
        opt.classList.remove('active');
    });
    
    // 激活当前选项
    option.classList.add('active');
    
    // 更新当前区域显示
    if (elements.currentRegion) {
        elements.currentRegion.textContent = getRegionName(region);
    }
}

// 图表类型切换
function handleChartTypeChange(e) {
    const button = e.currentTarget;
    chartType = button.dataset.type;
    
    // 更新按钮状态
    document.querySelectorAll('.chart-type-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    button.classList.add('active');
    
    // 更新图表
    if (currentData) {
        updateChart(currentData);
    }
}

// 数据加载处理 - 添加登录检查
async function loadData() {
    // 1. 首先检查用户是否登录
    if (!currentUser) {
        alert('请先登录以查询数据');
        showAuthModal();
        return;
    }
    
    // 2. 原来的验证代码
    if (!validateFilters()) return;
    
    try {
        const region = getSelectedRegion();
        const gasType = elements.gasTypeSelect.value;
        const selectedGas = elements.gasSelect.value;
        const startYear = parseInt(elements.startYear.value);
        const endYear = parseInt(elements.endYear.value);
        
        console.log('查询参数:', { region, gasType, selectedGas, startYear, endYear });
        
        let data;
        
        if (selectedGas === 'all') {
            data = await loadMultipleGases(gasType, region, startYear, endYear);
        } else {
            data = await loadSingleGas(selectedGas, region, startYear, endYear);
        }
        
        console.log('加载的数据:', data);
        
        if (!data || !data.gases || data.gases.length === 0) {
            console.warn('没有找到匹配的数据');
            showNoDataState();
            return;
        }
        
        currentData = data;
        
        // 更新UI
        updateChart(data);
        updateTable(data);
        updateChartLegend(data.gases);
        
        // 更新标题
        updateChartTitle(region, gasType, selectedGas);
        
        // 更新数据计数
        updateDataCount(data);
        
        console.log(`成功加载 ${data.gases.length} 项研究数据`);
    } catch (error) {
        console.error('数据加载失败:', error);
        showNoDataState();
    }
}

// 验证过滤器
function validateFilters() {
    const startYear = parseInt(elements.startYear.value);
    const endYear = parseInt(elements.endYear.value);
    
    if (isNaN(startYear) || isNaN(endYear)) {
        alert('请输入有效的年份');
        return false;
    }
    
    if (startYear > endYear) {
        alert('起始年份不能大于结束年份');
        return false;
    }
    
    return true;
}

// 获取选中区域
function getSelectedRegion() {
    const activeOption = document.querySelector('.region-option.active');
    return activeOption ? activeOption.dataset.region : 'global';
}

// 区域名称映射
function getRegionName(regionCode) {
    const regions = {
        'global': '全球',
        'china': '中国',
        'usa': '美国'
    };
    return regions[regionCode] || regionCode;
}

// 加载多个气体
async function loadMultipleGases(gasType, region, startYear, endYear) {
    const gases = gasType === 'all' ? getAllGases() : (window.gasOptions[gasType] || []);
    const allStudies = [];
    
    for (const gas of gases) {
        if (realData[gas]) {
            const gasStudies = extractGasStudies(gas, region, startYear, endYear);
            allStudies.push(...gasStudies);
        }
    }
    
    if (allStudies.length === 0) {
        return null;
    }
    
    const years = generateYearArray(startYear, endYear);
    
    return {
        region: getRegionName(region),
        gasType,
        gases: allStudies,
        years,
        unit: 'Gg'
    };
}

// 加载单个气体
async function loadSingleGas(gasName, region, startYear, endYear) {
    if (!realData[gasName]) {
        return null;
    }
    
    const studies = extractGasStudies(gasName, region, startYear, endYear);
    
    if (studies.length === 0) {
        return null;
    }
    
    const years = generateYearArray(startYear, endYear);
    
    return {
        region: getRegionName(region),
        gasName,
        gasType: realData[gasName].type,
        gases: studies,
        years,
        unit: 'Gg'
    };
}

// 提取气体研究数据
function extractGasStudies(gasName, region, startYear, endYear) {
    const data = realData[gasName]?.data;
    if (!data) return [];
    
    const years = data.years || [];
    const studies = data.studies || {};
    const regionData = [];
    
    // 收集研究名称
    const studyNames = new Set();
    Object.keys(studies).forEach(name => {
        // 移除.1或.2后缀（如果存在）
        const baseName = name.replace(/\.(1|2)$/, '');
        studyNames.add(baseName);
    });
    
    // 处理每个研究
    studyNames.forEach(studyName => {
        const emissionData = studies[studyName] || [];
        const values = [];
        let hasData = false;
        
        years.forEach((year, index) => {
            if (year >= startYear && year <= endYear) {
                const emissionValue = emissionData[index];
                
                if (emissionValue !== null && emissionValue !== undefined && emissionValue !== '') {
                    const numValue = parseFloat(emissionValue);
                    if (!isNaN(numValue)) {
                        values.push({
                            year,
                            value: numValue
                        });
                        hasData = true;
                    } else {
                        values.push({ year, value: null });
                    }
                } else {
                    values.push({ year, value: null });
                }
            }
        });
        
        if (hasData) {
            regionData.push({
                name: studyName,
                gasName: gasName,
                data: values
            });
        }
    });
    
    return regionData;
}

// 生成年份数组
function generateYearArray(start, end) {
    const years = [];
    for (let year = start; year <= end; year++) {
        years.push(year);
    }
    return years;
}

// 更新图表
function updateChart(data) {
    const ctx = document.getElementById('emissionsChart')?.getContext('2d');
    if (!ctx) return;
    
    // 销毁现有图表
    if (chartInstance) {
        chartInstance.destroy();
    }
    
    // 准备数据
    const datasets = [];
    const colors = generateChartColors(data.gases.length);
    
    data.gases.forEach((gas, index) => {
        const color = colors[index % colors.length];
        
        // 提取有数据的点
        const chartData = data.years.map(year => {
            const point = gas.data.find(d => d.year === year);
            return point ? point.value : null;
        });
        
        // 创建数据集
        const dataset = {
            label: gas.name,
            data: chartData,
            borderColor: color,
            backgroundColor: chartType === 'bar' ? color : 'transparent',
            borderWidth: 2,
            fill: false,
            tension: 0,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: color,
            pointBorderColor: '#fff',
            pointBorderWidth: 2
        };
        
        datasets.push(dataset);
    });
    
    // 检查是否有数据
    const hasChartData = datasets.some(ds => ds.data.some(v => v !== null));
    if (!hasChartData) {
        showNoDataState();
        return;
    }
    
    // 创建图表
    chartInstance = new Chart(ctx, {
        type: chartType,
        data: {
            labels: data.years,
            datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    callbacks: {
                        label: function(context) {
                            const value = context.parsed.y;
                            if (value === null) return '无数据';
                            return `${context.dataset.label}: ${formatNumber(value)} Gg`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { color: 'rgba(255, 255, 255, 0.6)' },
                    title: {
                        display: true,
                        text: '年份',
                        color: 'rgba(255, 255, 255, 0.8)'
                    }
                },
                y: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: { 
                        color: 'rgba(255, 255, 255, 0.6)',
                        callback: value => `${value} Gg`
                    },
                    title: {
                        display: true,
                        text: '排放量 (Gg)',
                        color: 'rgba(255, 255, 255, 0.8)'
                    },
                    beginAtZero: true
                }
            }
        }
    });
    
    // 显示图表容器
    showChartContainer(true);
}

// 生成图表颜色
function generateChartColors(count) {
    const colors = [
        '#667eea', '#764ba2', '#f093fb', '#f5576c',
        '#4facfe', '#00f2fe', '#43e97b', '#38f9d7',
        '#fa709a', '#fee140', '#96fbc4', '#f9d423'
    ];
    
    return Array.from({ length: count }, (_, i) => colors[i % colors.length]);
}

// 更新图表图例
function updateChartLegend(gases) {
    const legendContainer = document.getElementById('chartLegend');
    if (!legendContainer) return;
    
    if (gases.length === 0) {
        legendContainer.innerHTML = '<div class="legend-empty">请选择数据查看图例</div>';
        legendContainer.classList.remove('scrollable');
        return;
    }
    
    const colors = generateChartColors(gases.length);
    const legendHTML = gases.map((gas, index) => `
        <div class="legend-item" title="${gas.name} (${gas.gasName || ''})">
            <div class="legend-color" style="background-color: ${colors[index]}"></div>
            <span class="legend-text">${gas.name}</span>
        </div>
    `).join('');
    
    legendContainer.innerHTML = legendHTML;
    
    // 检查是否需要滚动条
    setTimeout(() => {
        const totalHeight = legendContainer.scrollHeight;
        const visibleHeight = legendContainer.clientHeight;
        
        if (totalHeight > visibleHeight) {
            legendContainer.classList.add('scrollable');
            // 添加滚动提示
            if (!legendContainer.querySelector('.legend-scroll-hint')) {
                const scrollHint = document.createElement('div');
                scrollHint.className = 'legend-scroll-hint';
                scrollHint.innerHTML = '<i class="fas fa-chevron-down"></i>';
                scrollHint.title = '滚动查看更多图例';
                legendContainer.appendChild(scrollHint);
            }
        } else {
            legendContainer.classList.remove('scrollable');
            const hint = legendContainer.querySelector('.legend-scroll-hint');
            if (hint) hint.remove();
        }
        
        // 确保图例高度正确
        legendContainer.style.height = 'auto';
        legendContainer.style.overflowY = totalHeight > 100 ? 'auto' : 'visible';
        
    }, 100);
}

// 监听图例滚动事件
function setupLegendScrollListener() {
    const legendContainer = document.getElementById('chartLegend');
    if (legendContainer) {
        legendContainer.addEventListener('scroll', function() {
            const hint = this.querySelector('.legend-scroll-hint');
            if (hint) {
                // 当用户滚动时，隐藏提示
                if (this.scrollTop > 10) {
                    hint.style.opacity = '0.3';
                } else {
                    hint.style.opacity = '0.7';
                }
            }
        });
    }
}

// 更新表格函数
function updateTable(data) {
    const table = elements.dataTable;
    if (!table) return;
    
    // 清空表格
    const thead = table.querySelector('thead');
    const tbody = table.querySelector('tbody');
    
    // 创建表头
    let headerHTML = '<tr>';
    headerHTML += '<th class="fixed-column">研究名称</th>';
    
    data.years.forEach(year => {
        headerHTML += `<th title="${year}">${year}</th>`;
    });
    
    headerHTML += '</tr>';
    thead.innerHTML = headerHTML;
    
    // 创建数据行
    let bodyHTML = '';
    const rows = data.gases.slice(0, 20);
    
    rows.forEach(gas => {
        bodyHTML += '<tr>';
        // 研究名称 - 允许换行
        bodyHTML += `<td class="fixed-column" title="${gas.name}">${gas.name}</td>`;
        
        // 数据列
        data.years.forEach(year => {
            const point = gas.data.find(d => d.year === year);
            if (point && point.value !== null) {
                bodyHTML += `<td title="${formatNumber(point.value)} Gg">${formatNumber(point.value)}</td>`;
            } else {
                bodyHTML += '<td class="no-data" title="无数据">-</td>';
            }
        });
        
        bodyHTML += '</tr>';
    });
    
    tbody.innerHTML = bodyHTML;
    
    // 更新表格信息
    updateTableInfo(data);
}

// 更新表格信息
function updateTableInfo(data) {
    if (elements.tableRows) {
        elements.tableRows.textContent = data.gases.length;
    }
    if (elements.tableYears) {
        elements.tableYears.textContent = data.years.length;
    }
    if (elements.tableUpdate) {
        elements.tableUpdate.textContent = new Date().toLocaleDateString('zh-CN');
    }
}

// 筛选表格
function filterTable() {
    const searchTerm = elements.tableSearch.value.toLowerCase();
    if (!searchTerm || !currentData) return;
    
    const tbody = elements.dataTable.querySelector('tbody');
    const rows = tbody.querySelectorAll('tr');
    
    rows.forEach(row => {
        const studyName = row.querySelector('.fixed-column').textContent.toLowerCase();
        row.style.display = studyName.includes(searchTerm) ? '' : 'none';
    });
}

// 更新图表标题
function updateChartTitle(region, gasType, selectedGas) {
    const regionName = getRegionName(region);
    const gasTypeName = getGasTypeName(gasType);
    
    let title = `${regionName} ${gasTypeName}`;
    if (selectedGas !== 'all') {
        title += ` - ${selectedGas}`;
    }
    
    if (elements.chartTitle) {
        elements.chartTitle.textContent = `${title} 排放趋势`;
    }
    
    if (elements.currentGas) {
        elements.currentGas.textContent = selectedGas === 'all' ? gasTypeName : selectedGas;
    }
}

// 更新数据计数
function updateDataCount(data) {
    const countElement = document.getElementById('dataCount');
    if (countElement) {
        countElement.textContent = data.gases.length;
    }
}

// 获取气体类型名称
function getGasTypeName(type) {
    const names = {
        'all': '全部气体',
        'CFC': 'CFC（氟氯烃）',
        'HCFC': 'HCFC（氢氯氟烃）',
        'HFC': 'HFC（氢氟烃）'
    };
    return names[type] || type;
}

// 显示无数据状态
function showNoDataState() {
    const overlay = document.querySelector('.chart-overlay');
    const noDataMessage = document.getElementById('noDataMessage');
    
    if (overlay) {
        overlay.style.display = 'flex';
    }
    if (noDataMessage) {
        noDataMessage.style.display = 'block';
    }
    
    // 清空表格
    if (elements.dataTable) {
        const tbody = elements.dataTable.querySelector('tbody');
        const thead = elements.dataTable.querySelector('thead');
        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="100" class="no-data-cell fixed-column">
                        <div class="empty-state">
                            <i class="fas fa-database"></i>
                            <p>暂无符合条件的数据</p>
                        </div>
                    </td>
                </tr>
            `;
        }
        if (thead) {
            thead.innerHTML = '<tr><th class="fixed-column">研究名称</th></tr>';
        }
    }
    
    // 清空图例
    const legendContainer = document.getElementById('chartLegend');
    if (legendContainer) {
        legendContainer.innerHTML = '<div class="legend-empty">暂无数据</div>';
    }
    
    // 更新表格信息
    if (elements.tableRows) elements.tableRows.textContent = '0';
    if (elements.tableYears) elements.tableYears.textContent = '0';
    if (elements.tableUpdate) elements.tableUpdate.textContent = '-';
    if (elements.dataCount) elements.dataCount.textContent = '0';
}

// 显示图表容器
function showChartContainer(show) {
    const overlay = document.querySelector('.chart-overlay');
    if (overlay) {
        overlay.style.display = show ? 'none' : 'flex';
    }
}

// 权限检查函数
function checkAuthBeforeDownload(format) {
    if (!currentUser) {
        alert('请先登录以下载数据');
        showAuthModal();
        return;
    }
    
    if (!currentData) {
        alert('没有可下载的数据');
        return;
    }
    
    downloadData(format);
}

function checkAuthBeforeDownloadChart() {
    if (!currentUser) {
        alert('请先登录以下载图表');
        showAuthModal();
        return;
    }
    
    if (!chartInstance) {
        alert('没有可下载的图表');
        return;
    }
    
    exportChart();
}

// 下载数据
function downloadData(format) {
    if (!currentData) {
        alert('没有可下载的数据');
        return;
    }
    
    if (format === 'csv') {
        const content = convertToCSV(currentData);
        const filename = `氟气体数据_${currentData.region}_${new Date().toISOString().split('T')[0]}.csv`;
        downloadFile(content, filename, 'text/csv');
    }
}

// 转换数据为CSV
function convertToCSV(data) {
    // 表头：研究名称 + 年份
    const headers = ['研究名称', ...data.years];
    const rows = data.gases.map(gas => {
        const row = [gas.name];
        data.years.forEach(year => {
            const point = gas.data.find(d => d.year === year);
            row.push(point?.value ?? '');
        });
        return row.join(',');
    });
    
    return [headers.join(','), ...rows].join('\n');
}

// 下载文件
function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
}

// 导出图表
function exportChart() {
    if (!chartInstance) {
        alert('请先加载图表');
        return;
    }
    
    const link = document.createElement('a');
    link.download = `氟气体图表_${new Date().toISOString().split('T')[0]}.png`;
    link.href = chartInstance.toBase64Image();
    link.click();
}

// 格式化数字
function formatNumber(num, decimals = 2) {
    if (num === null || num === undefined) return '-';
    return parseFloat(num).toFixed(decimals);
}

// 验证码发送函数
async function sendVerificationCode() {
    const email = document.getElementById('registerEmail')?.value;
    const phone = document.getElementById('registerPhone')?.value;
    
    if (!email && !phone) {
        alert('请输入邮箱或手机号');
        return;
    }
    
    const sendBtn = document.getElementById('sendCodeBtn');
    if (!sendBtn) return;
    
    // 禁用发送按钮
    sendBtn.disabled = true;
    sendBtn.classList.add('counting');
    
    // 开始倒计时
    let countdown = 60;
    sendBtn.textContent = `${countdown}秒后重发`;
    
    countdownTimer = setInterval(() => {
        countdown--;
        sendBtn.textContent = `${countdown}秒后重发`;
        
        if (countdown <= 0) {
            clearInterval(countdownTimer);
            sendBtn.disabled = false;
            sendBtn.classList.remove('counting');
            sendBtn.textContent = '发送验证码';
        }
    }, 1000);
    
    try {
        // 模拟发送验证码
        console.log(`向 ${email || phone} 发送验证码`);
        alert('验证码已发送（模拟），请查看邮箱或手机');
    } catch (error) {
        console.error('发送验证码失败:', error);
        alert('发送验证码失败，请检查网络');
        // 重置按钮
        clearInterval(countdownTimer);
        sendBtn.disabled = false;
        sendBtn.classList.remove('counting');
        sendBtn.textContent = '发送验证码';
    }
}

// 认证相关函数
function switchAuthTab(tab) {
    const loginTab = elements.loginTab;
    const registerTab = elements.registerTab;
    const loginForm = elements.loginForm;
    const registerForm = elements.registerForm;
    
    if (tab === 'login') {
        loginTab?.classList.add('active');
        registerTab?.classList.remove('active');
        loginForm?.classList.add('active');
        registerForm?.classList.remove('active');
    } else {
        registerTab?.classList.add('active');
        loginTab?.classList.remove('active');
        registerForm?.classList.add('active');
        loginForm?.classList.remove('active');
    }
}

function showAuthModal() {
    const modal = elements.authModal;
    if (modal) {
        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden';
    }
}

function hideAuthModal() {
    const modal = elements.authModal;
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('loginEmail')?.value;
    const password = document.getElementById('loginPassword')?.value;
    
    if (!email || !password) {
        alert('请输入邮箱和密码');
        return;
    }
    
    // 模拟登录过程
    setTimeout(() => {
        currentUser = {
            name: '科研用户',
            email: email,
            institution: '中国科学院',
            role: '高级研究员',
            joinDate: new Date().toISOString()
        };
        
        localStorage.setItem('fgasUser', JSON.stringify(currentUser));
        updateAuthUI(true);
        hideAuthModal();
        alert('登录成功！欢迎回来');
    }, 500);
}

async function handleRegister(e) {
    e.preventDefault();
    
    const name = document.getElementById('registerName')?.value;
    const email = document.getElementById('registerEmail')?.value;
    const password = document.getElementById('registerPassword')?.value;
    const confirmPassword = document.getElementById('registerConfirmPassword')?.value;
    const institution = document.getElementById('registerInstitution')?.value;
    const verificationCode = document.getElementById('verificationCode')?.value;
    
    // 验证数据
    if (!name || !email || !password || !confirmPassword || !institution || !verificationCode) {
        alert('请填写所有必填字段');
        return;
    }
    
    if (password !== confirmPassword) {
        alert('两次输入的密码不一致');
        return;
    }
    
    if (password.length < 8) {
        alert('密码长度至少8位');
        return;
    }
    
    if (!verificationCode || verificationCode.length !== 6) {
        alert('请输入6位验证码');
        return;
    }
    
    // 模拟验证码验证
    if (verificationCode !== '123456') {
        alert('验证码错误，测试验证码为：123456');
        return;
    }
    
    setTimeout(() => {
        currentUser = {
            name: name,
            email: email,
            institution: institution,
            role: '研究员',
            joinDate: new Date().toISOString(),
            verified: true
        };
        
        localStorage.setItem('fgasUser', JSON.stringify(currentUser));
        updateAuthUI(true);
        hideAuthModal();
        alert('注册成功！欢迎使用氟气体数据平台');
        
        // 清除倒计时
        if (countdownTimer) {
            clearInterval(countdownTimer);
        }
        
        // 重置表单
        e.target.reset();
    }, 500);
}

function handleLogout() {
    if (confirm('确定要退出登录吗？')) {
        currentUser = null;
        localStorage.removeItem('fgasUser');
        updateAuthUI(false);
        alert('已成功退出系统');
    }
}