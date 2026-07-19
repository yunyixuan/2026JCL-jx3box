// JCL 数据列表模块 - 包含筛选、查找、多选、屏蔽等功能
class JCLTable {
    constructor(instanceId) {
        this.instanceId = instanceId || 'table_' + Math.random().toString(36).substr(2, 9);
        this.rows = [];
        this.filteredRows = [];
        this.selectedRows = new Set();
        this.hiddenRows = new Set();
        this.hiddenColumns = new Set();
        this.filters = {};
        this.sortColumn = -1;
        this.sortAsc = true;
        this.currentPage = 1;
        this.pageSize = 100;
        this.columnFilters = {};
        this.containerId = '';
        this.activeDropdown = null; // 跟踪当前打开的筛选下拉
        this.timeRangeFilter = null; // 时间范围筛选 [startTime, endTime]
        this.zeroFilter = false;     // 隐藏数值为0的行
        this.emptyNameFilter = false; // 隐藏无名称的行

        // 注册到全局
        if (!window.__jclTableInstances) window.__jclTableInstances = {};
        window.__jclTableInstances[this.instanceId] = this;
    }

    // 设置数据
    setData(rows) {
        this.rows = rows;
        this.filteredRows = [...rows];
        this.selectedRows.clear();
        this.hiddenRows.clear();
        this.timeRangeFilter = null;
        this.currentPage = 1;
        this._updateColumnFilters();
    }

    // 更新列筛选选项
    _updateColumnFilters() {
        this.columnFilters = {};
        let titles = JCL_CONFIG.csvTitle;
        for (let i = 0; i < titles.length; i++) {
            let values = new Set();
            for (let row of this.rows) {
                let val = row[i] !== undefined ? String(row[i]) : '';
                if (val) values.add(val);
            }
            this.columnFilters[i] = Array.from(values).sort();
        }
    }

    // 渲染表格
    render(containerId) {
        this.containerId = containerId;
        let container = document.getElementById(containerId);
        if (!container) return;

        let titles = JCL_CONFIG.csvTitle;
        let totalPages = Math.ceil(this.filteredRows.length / this.pageSize) || 1;
        let start = (this.currentPage - 1) * this.pageSize;
        let end = Math.min(start + this.pageSize, this.filteredRows.length);
        let pageRows = this.filteredRows.slice(start, end);
        let iid = this.instanceId;

        let html = '';

        // 工具栏
        html += '<div class="table-toolbar">';
        html += '<div class="table-toolbar-left">';
        html += '<span class="table-info">共 ' + this.filteredRows.length + ' 条记录</span>';
        html += '<button class="btn btn-sm" onclick="window.__jclTableInstances[\'' + iid + '\'].exportCSV()">导出CSV</button>';
        html += '<button class="btn btn-sm" onclick="window.__jclTableInstances[\'' + iid + '\'].clearFilters()">清除筛选</button>';
        html += '<button class="btn btn-sm" onclick="window.__jclTableInstances[\'' + iid + '\'].hideSelected()">隐藏选中</button>';
        html += '<button class="btn btn-sm filter-toggle' + (this.zeroFilter ? ' active' : '') + '" onclick="window.__jclTableInstances[\'' + iid + '\'].toggleZeroFilter()">隐藏零值</button>';
        html += '<button class="btn btn-sm filter-toggle' + (this.emptyNameFilter ? ' active' : '') + '" onclick="window.__jclTableInstances[\'' + iid + '\'].toggleEmptyNameFilter()">隐藏空名称</button>';
        html += '</div>';
        html += '<div class="table-toolbar-right">';
        html += '<input type="text" class="table-search" id="search-' + iid + '" placeholder="全局搜索..." onkeydown="if(event.key===\'Enter\')window.__jclTableInstances[\'' + iid + '\'].globalSearch(this.value)">';
        html += '<button class="btn btn-sm" onclick="var inp=document.getElementById(\'search-' + iid + '\');window.__jclTableInstances[\'' + iid + '\'].globalSearch(inp.value)">搜索</button>';
        html += '</div>';
        html += '</div>';

        // 表格
        html += '<div class="table-wrapper"><table class="data-table">';
        html += '<thead><tr>';

        // 选择列
        html += '<th class="th-check"><input type="checkbox" onchange="window.__jclTableInstances[\'' + iid + '\'].toggleAll(this.checked)"></th>';

        // 表头
        for (let i = 0; i < titles.length; i++) {
            if (this.hiddenColumns.has(i)) continue;
            let sortIcon = '';
            if (this.sortColumn === i) {
                sortIcon = this.sortAsc ? ' ▲' : ' ▼';
            }
            html += '<th>' + titles[i] + sortIcon + '<div class="col-resize-handle"></div></th>';
        }
        html += '</tr></thead>';

        // 表体
        html += '<tbody>';
        for (let rowIdx = 0; rowIdx < pageRows.length; rowIdx++) {
            let row = pageRows[rowIdx];
            let globalIdx = start + rowIdx;
            let isSelected = this.selectedRows.has(globalIdx);
            let rowClass = isSelected ? 'selected' : '';
            html += '<tr class="' + rowClass + '" data-idx="' + globalIdx + '">';
            html += '<td class="td-check"><input type="checkbox" ' + (isSelected ? 'checked' : '') + ' onchange="window.__jclTableInstances[\'' + iid + '\'].toggleRow(' + globalIdx + ', this.checked)"></td>';

            for (let i = 0; i < titles.length; i++) {
                if (this.hiddenColumns.has(i)) continue;
                let val = row[i] !== undefined ? String(row[i]) : '';
                html += '<td class="td-' + titles[i].replace(/[^a-zA-Z\u4e00-\u9fff]/g, '_') + '">' + this._escapeHtml(val) + '</td>';
            }
            html += '</tr>';
        }
        html += '</tbody></table></div>';

        // 分页
        html += '<div class="table-pagination">';
        html += '<button class="btn btn-sm" onclick="window.__jclTableInstances[\'' + iid + '\'].goPage(1)" ' + (this.currentPage <= 1 ? 'disabled' : '') + '>首页</button>';
        html += '<button class="btn btn-sm" onclick="window.__jclTableInstances[\'' + iid + '\'].goPage(' + (this.currentPage - 1) + ')" ' + (this.currentPage <= 1 ? 'disabled' : '') + '>上一页</button>';
        html += '<span class="page-info">第 ' + this.currentPage + ' / ' + totalPages + ' 页</span>';
        html += '<button class="btn btn-sm" onclick="window.__jclTableInstances[\'' + iid + '\'].goPage(' + (this.currentPage + 1) + ')" ' + (this.currentPage >= totalPages ? 'disabled' : '') + '>下一页</button>';
        html += '<button class="btn btn-sm" onclick="window.__jclTableInstances[\'' + iid + '\'].goPage(' + totalPages + ')" ' + (this.currentPage >= totalPages ? 'disabled' : '') + '>末页</button>';
        html += '<span class="page-size">每页 <input type="number" value="' + this.pageSize + '" min="10" max="500" onchange="window.__jclTableInstances[\'' + iid + '\'].setPageSize(this.value)"> 条</span>';
        html += '</div>';

        container.innerHTML = html;
        this._bindColumnResize(container);
    }

    _escapeHtml(str) {
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    _escapeAttr(str) {
        return String(str).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    // 列宽拖动调整
    _bindColumnResize(container) {
        const table = container.querySelector('.data-table');
        if (!table) return;
        const handles = table.querySelectorAll('.col-resize-handle');
        let startX, startWidth, targetTh;

        const onMouseDown = (e) => {
            targetTh = e.target.closest('th');
            if (!targetTh) return;
            startX = e.pageX;
            startWidth = targetTh.offsetWidth;
            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
            e.preventDefault();
        };

        const onMouseMove = (e) => {
            if (!targetTh) return;
            const dx = e.pageX - startX;
            const newWidth = Math.max(40, startWidth + dx);
            targetTh.style.width = newWidth + 'px';
            targetTh.style.minWidth = newWidth + 'px';
        };

        const onMouseUp = () => {
            targetTh = null;
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
        };

        handles.forEach(h => h.addEventListener('mousedown', onMouseDown));
    }

    // 全局搜索
    globalSearch(query) {
        if (!query) {
            this.filteredRows = [...this.rows];
        } else {
            query = query.toLowerCase();
            this.filteredRows = this.rows.filter(row => {
                return row.some(cell => {
                    return String(cell || '').toLowerCase().includes(query);
                });
            });
        }
        this.currentPage = 1;
        this.render(this.containerId);
    }

    // 列筛选
    filterColumn(colIdx, value) {
        if (!value) {
            delete this.filters[colIdx];
        } else {
            value = value.toLowerCase();
            this.filters[colIdx] = (row) => String(row[colIdx] || '').toLowerCase().includes(value);
        }
        this._applyAllFilters();
        this.currentPage = 1;
        this.render(this.containerId);
    }

    // 列值筛选
    filterColumnValue(colIdx, value) {
        if (!value) {
            delete this.filters[colIdx];
        } else {
            this.filters[colIdx] = (row) => String(row[colIdx] || '') === value;
        }
        this._applyAllFilters();
        this.currentPage = 1;
        this.render(this.containerId);
    }

    _applyAllFilters() {
        this.filteredRows = this.rows.filter((row, idx) => {
            if (this.hiddenRows.has(idx)) return false;
            // 时间范围过滤
            if (this.timeRangeFilter) {
                let timeSec = (parseInt(row[1]) || 0) * 0.0625;
                if (timeSec < this.timeRangeFilter[0] || timeSec > this.timeRangeFilter[1]) return false;
            }
            // 隐藏零值：技能数值列为0或空
            if (this.zeroFilter) {
                let val = String(row[9] || '').trim();
                if (val === '0' || val === '') return false;
            }
            // 隐藏空名称：技能列和描述列均为空
            if (this.emptyNameFilter) {
                let skill = String(row[10] || '').trim();
                let desc = String(row[11] || '').trim();
                if (skill === '' && desc === '') return false;
            }
            for (let [, filterFn] of Object.entries(this.filters)) {
                if (!filterFn(row)) return false;
            }
            return true;
        });
    }

    // 排序
    sortBy(colIdx) {
        if (this.sortColumn === colIdx) {
            this.sortAsc = !this.sortAsc;
        } else {
            this.sortColumn = colIdx;
            this.sortAsc = true;
        }

        this.filteredRows.sort((a, b) => {
            let va = a[colIdx] !== undefined ? String(a[colIdx]) : '';
            let vb = b[colIdx] !== undefined ? String(b[colIdx]) : '';
            let na = parseFloat(va);
            let nb = parseFloat(vb);
            if (!isNaN(na) && !isNaN(nb)) {
                return this.sortAsc ? na - nb : nb - na;
            }
            return this.sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
        });

        this.render(this.containerId);
    }

    // 切换行选择
    toggleRow(idx, checked) {
        if (checked) this.selectedRows.add(idx);
        else this.selectedRows.delete(idx);
    }

    // 全选/取消全选
    toggleAll(checked) {
        let start = (this.currentPage - 1) * this.pageSize;
        let end = Math.min(start + this.pageSize, this.filteredRows.length);
        for (let i = start; i < end; i++) {
            if (checked) this.selectedRows.add(i);
            else this.selectedRows.delete(i);
        }
        this.render(this.containerId);
    }

    // 隐藏选中行
    hideSelected() {
        for (let idx of this.selectedRows) {
            this.hiddenRows.add(idx);
        }
        this.selectedRows.clear();
        this._applyAllFilters();
        this.render(this.containerId);
    }

    // 隐藏列
    hideColumn(colIdx) {
        this.hiddenColumns.add(colIdx);
        this.render(this.containerId);
    }

    // 显示列
    showColumn(colIdx) {
        this.hiddenColumns.delete(colIdx);
        this.render(this.containerId);
    }

    // 清除筛选
    clearFilters() {
        this.filters = {};
        this.timeRangeFilter = null;
        this.zeroFilter = false;
        this.emptyNameFilter = false;
        this.filteredRows = [...this.rows];
        this.hiddenRows.clear();
        this.hiddenColumns.clear();
        this.selectedRows.clear();
        this.sortColumn = -1;
        this.currentPage = 1;
        this.render(this.containerId);
    }

    // 切换隐藏零值
    toggleZeroFilter() {
        this.zeroFilter = !this.zeroFilter;
        this._applyAllFilters();
        this.currentPage = 1;
        this.render(this.containerId);
    }

    // 切换隐藏空名称
    toggleEmptyNameFilter() {
        this.emptyNameFilter = !this.emptyNameFilter;
        this._applyAllFilters();
        this.currentPage = 1;
        this.render(this.containerId);
    }

    // 分页
    goPage(page) {
        let totalPages = Math.ceil(this.filteredRows.length / this.pageSize) || 1;
        this.currentPage = Math.max(1, Math.min(page, totalPages));
        this.render(this.containerId);
    }

    setPageSize(size) {
        this.pageSize = Math.max(10, Math.min(500, parseInt(size) || 100));
        this.currentPage = 1;
        this.render(this.containerId);
    }

    // 导出CSV
    exportCSV() {
        let titles = JCL_CONFIG.csvTitle;
        let rows = this.filteredRows.length > 0 ? this.filteredRows : this.rows;
        let csvContent = '\uFEFF' + titles.join(',') + '\n';

        for (let row of rows) {
            let line = [];
            for (let i = 0; i < titles.length; i++) {
                let val = row[i] !== undefined ? String(row[i]) : '';
                if (val.includes(',') || val.includes('"') || val.includes('\n')) {
                    val = '"' + val.replace(/"/g, '""') + '"';
                }
                line.push(val);
            }
            csvContent += line.join(',') + '\n';
        }

        let blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        let url = URL.createObjectURL(blob);
        let link = document.createElement('a');
        link.href = url;
        link.download = 'jcl_data_' + new Date().toISOString().slice(0, 19).replace(/:/g, '-') + '.csv';
        link.click();
        URL.revokeObjectURL(url);
    }

    // 根据时间范围过滤
    filterByTimeRange(startTime, endTime) {
        this.timeRangeFilter = [startTime, endTime];
        this._applyAllFilters();
        this.currentPage = 1;
        this.render(this.containerId);
    }

    // 切换列筛选下拉菜单
    toggleFilterDropdown(colIdx, iconElement) {
        // 如果已有打开的相同下拉，关闭它
        if (this.activeDropdown && this.activeDropdown.colIdx === colIdx) {
            this._closeFilterDropdown();
            return;
        }
        // 关闭其他下拉
        this._closeFilterDropdown();

        let values = this.columnFilters[colIdx] || [];
        if (values.length === 0) return;

        let iid = this.instanceId;
        let dropdown = document.createElement('div');
        dropdown.className = 'filter-dropdown';
        dropdown.setAttribute('data-col', colIdx);

        // 搜索框
        let searchHtml = '<div class="filter-dropdown-search"><input type="text" placeholder="搜索..." oninput="window.__jclTableInstances[\'' + iid + '\']._filterDropdownSearch(this.value, ' + colIdx + ')"></div>';

        // 全选/取消全选
        let itemHtml = '<div class="filter-dropdown-actions"><label><input type="checkbox" checked onchange="window.__jclTableInstances[\'' + iid + '\']._filterDropdownToggleAll(this.checked, ' + colIdx + ')"> 全选</label></div>';

        // 值列表
        itemHtml += '<div class="filter-dropdown-list" id="filter-list-' + iid + '-' + colIdx + '">';
        for (let val of values) {
            let displayVal = val.length > 30 ? val.substring(0, 30) + '...' : val;
            itemHtml += '<label class="filter-dropdown-item"><input type="checkbox" checked value="' + this._escapeAttr(val) + '" onchange="window.__jclTableInstances[\'' + iid + '\']._onFilterDropdownChange(' + colIdx + ')"> ' + this._escapeHtml(displayVal) + '</label>';
        }
        itemHtml += '</div>';

        // 按钮
        itemHtml += '<div class="filter-dropdown-btns"><button class="btn btn-sm" onclick="window.__jclTableInstances[\'' + iid + '\']._applyFilterDropdown(' + colIdx + ')">确定</button><button class="btn btn-sm" onclick="window.__jclTableInstances[\'' + iid + '\']._closeFilterDropdown()">取消</button></div>';

        dropdown.innerHTML = searchHtml + itemHtml;

        // 定位
        let rect = iconElement.getBoundingClientRect();
        dropdown.style.position = 'fixed';
        dropdown.style.top = (rect.bottom + 2) + 'px';
        dropdown.style.left = (rect.left - 100) + 'px';

        document.body.appendChild(dropdown);
        this.activeDropdown = { colIdx: colIdx, element: dropdown };

        // 点击外部关闭
        let self = this;
        setTimeout(() => {
            document.addEventListener('click', self._dropdownOutsideHandler = function(e) {
                if (!dropdown.contains(e.target) && e.target !== iconElement) {
                    self._closeFilterDropdown();
                }
            });
        }, 0);
    }

    _closeFilterDropdown() {
        if (this.activeDropdown) {
            if (this.activeDropdown.element.parentNode) {
                this.activeDropdown.element.parentNode.removeChild(this.activeDropdown.element);
            }
            this.activeDropdown = null;
        }
        if (this._dropdownOutsideHandler) {
            document.removeEventListener('click', this._dropdownOutsideHandler);
            this._dropdownOutsideHandler = null;
        }
    }

    _filterDropdownSearch(query, colIdx) {
        let listEl = document.getElementById('filter-list-' + this.instanceId + '-' + colIdx);
        if (!listEl) return;
        let items = listEl.querySelectorAll('.filter-dropdown-item');
        query = query.toLowerCase();
        for (let item of items) {
            let text = item.textContent.toLowerCase();
            item.style.display = query ? (text.includes(query) ? '' : 'none') : '';
        }
    }

    _filterDropdownToggleAll(checked, colIdx) {
        let listEl = document.getElementById('filter-list-' + this.instanceId + '-' + colIdx);
        if (!listEl) return;
        let checkboxes = listEl.querySelectorAll('input[type="checkbox"]');
        for (let cb of checkboxes) {
            cb.checked = checked;
        }
    }

    _onFilterDropdownChange(colIdx) {
        // 更新全选复选框状态
        let listEl = document.getElementById('filter-list-' + this.instanceId + '-' + colIdx);
        if (!listEl) return;
        let checkboxes = listEl.querySelectorAll('input[type="checkbox"]');
        let allChecked = true;
        for (let cb of checkboxes) {
            if (!cb.checked) { allChecked = false; break; }
        }
        let actionsDiv = listEl.parentElement.querySelector('.filter-dropdown-actions');
        if (actionsDiv) {
            let allCb = actionsDiv.querySelector('input[type="checkbox"]');
            if (allCb) allCb.checked = allChecked;
        }
    }

    _applyFilterDropdown(colIdx) {
        let listEl = document.getElementById('filter-list-' + this.instanceId + '-' + colIdx);
        if (!listEl) return;
        let checkboxes = listEl.querySelectorAll('input[type="checkbox"]');
        let selectedValues = new Set();
        for (let cb of checkboxes) {
            if (cb.checked) selectedValues.add(cb.value);
        }

        let allValues = this.columnFilters[colIdx] || [];
        if (selectedValues.size === 0 || selectedValues.size === allValues.length) {
            // 全部选中 = 无筛选
            delete this.filters[colIdx];
        } else {
            this.filters[colIdx] = (row) => selectedValues.has(String(row[colIdx] || ''));
        }

        this._closeFilterDropdown();
        this._applyAllFilters();
        this.currentPage = 1;
        this.render(this.containerId);
    }
}