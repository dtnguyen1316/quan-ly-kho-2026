const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { test } = require('node:test');

const html = fs.readFileSync('index.html', 'utf8');
const start = html.indexOf('function getStockExportProducts()');
const end = html.indexOf('// 2. XUẤT FILE MẪU BÁN HÀNG TỰ ĐỘNG', start);
assert(start >= 0 && end > start);

function setup(products) {
  let workbook, fileName, toast;
  class Workbook {
    addWorksheet(name, options) {
      this.sheet = {
        name, options, rows: [], columns: null, pageSetup: null, views: [], merges: [],
        mergeCells: (...range) => this.sheet.merges.push(range),
        addRow(values) {
          const row = { values, cells: {}, number: this.rows.length + 1 };
          row.getCell = index => {
            if (!row.cells[index]) {
              const cell = {};
              Object.defineProperty(cell, 'value', {
                get: () => row.values[index - 1],
                set: value => { row.values[index - 1] = value; }
              });
              row.cells[index] = cell;
            }
            return row.cells[index];
          };
          this.rows.push(row);
          return row;
        }
      };
      return this.sheet;
    }
  }
  const context = {
    document: { getElementById: id => ({ value: id === 'stock-filter-op' ? 'all' : '' }) },
    window: { products, matchesProductCategoryGroup: () => true },
    selectedCategoriesFilter: [], matchChip: () => true,
    ExcelJS: { Workbook }, XL_WHITE: {}, XL_INT: '#,##0', ROW_COLORS: ['F1', 'F2'],
    XL_BORDER: {}, xlFill: argb => ({ fgColor: { argb } }),
    xlPaintRow: (row, columns, background, font, alignments) => {
      for (let index = 1; index <= columns; index++) {
        const cell = row.getCell(index);
        cell.fill = { fgColor: { argb: background } };
        if (font) cell.font = font;
        cell.alignment = { horizontal: alignments[index - 1] };
      }
    },
    xlTitle: (sheet, text, columns, background, size, height) => {
      const row = sheet.addRow([text]);
      sheet.mergeCells(row.number, 1, row.number, columns);
      for (let index = 1; index <= columns; index++) {
        const cell = row.getCell(index);
        cell.fill = { fgColor: { argb: background } };
        cell.font = { size, bold: true, color: { argb: 'FFFFFFFF' } };
      }
      row.height = height;
    },
    xlDownload: async (wb, name) => { workbook = wb; fileName = name; },
    showToast: message => { toast = message; }
  };
  vm.createContext(context);
  vm.runInContext(html.slice(start, end), context);
  return {
    run: () => context.exportStockSummaryToExcel(),
    result: () => ({ workbook, fileName, toast })
  };
}

test('Multiple categories export as parallel colored tables with sorted products', async () => {
  const app = setup([
    { name: 'Gái TD10', stock: 4, category: 'Gái 10' },
    { name: 'Gái TD2', stock: 12, category: 'Gái 2' },
    { name: 'Đầm 2', stock: 5, category: 'Đầm' },
    { name: 'Đầm 1', stock: 0, code: 'not-exported', category: 'Đầm' }
  ]);
  await app.run();
  const { workbook, fileName, toast } = app.result();
  const sheet = workbook.sheet;
  assert.equal(sheet.name, 'Ton_Kho');
  assert.equal(sheet.rows[0].values[0], 'BÁO CÁO TỒN KHO GỌN');
  assert.match(sheet.rows[1].values[0], /4 SẢN PHẨM.*TỔNG TỒN 21.*3 DANH MỤC/);
  assert.match(sheet.rows[2].values[0], /4 CẢNH BÁO.*1 HẾT HÀNG/);
  assert.deepEqual([0, 1, 2].map(index => sheet.rows[3].values[index * 4]), ['Đầm', 'Gái 10', 'Gái 2']);
  assert.deepEqual([0, 1, 2].map(index => Array.from({ length: 3 }, (_, column) =>
    sheet.rows[4].values[index * 4 + column])), [
    ['STT', 'TÊN SẢN PHẨM', 'TỒN KHO'],
    ['STT', 'TÊN SẢN PHẨM', 'TỒN KHO'],
    ['STT', 'TÊN SẢN PHẨM', 'TỒN KHO']
  ]);
  assert.deepEqual([0, 1, 2].map(index => sheet.rows[5].values[index * 4 + 1]), ['Đầm 1', 'Gái TD10', 'Gái TD2']);
  assert.equal(sheet.rows[6].values[1], 'Đầm 2');
  assert.equal(new Set([1, 5, 9].map(column => sheet.rows[3].getCell(column).fill.fgColor.argb)).size, 3);
  assert.equal(sheet.rows[5].getCell(1).fill.fgColor.argb, 'FFFFF3CD');
  assert.equal(sheet.rows[5].getCell(1).fill.fgColor.argb, sheet.rows[6].getCell(1).fill.fgColor.argb);
  assert.equal(sheet.columns.length, 11);
  assert.equal(sheet.merges.length, 6);
  assert.equal(sheet.views[0].state, 'frozen');
  assert.equal(sheet.views[0].ySplit, 5);
  assert(sheet.views[0].zoomScale <= 100);
  assert.equal(sheet.pageSetup.orientation, 'landscape');
  assert.match(fileName, /^Bao_Cao_Ton_Kho_Gon_\d{4}-\d{2}-\d{2}\.xlsx$/);
  assert.equal(toast, 'Đã xuất danh sách tồn kho gọn.');
});

test('Only the five lowest stock products in each category get the warning color', async () => {
  const stocks = [50, 60, 10, 40, 20, 30, 5];
  const products = ['A', 'B'].flatMap(category => stocks.map((stock, index) => ({
    name: `${category} ${index + 1}`,
    stock: stock + (category === 'B' ? 20 : 0),
    category
  })));
  const app = setup(products);
  await app.run();
  const sheet = app.result().workbook.sheet;
  const expectedWarningRows = new Set([2, 3, 4, 5, 6]);

  for (const startColumn of [1, 5]) {
    const warningRows = [];
    for (let index = 0; index < 7; index++) {
      const row = sheet.rows[index + 5];
      if (row.getCell(startColumn).fill.fgColor.argb === 'FFFFF3CD') warningRows.push(index);
    }
    assert.deepEqual(new Set(warningRows), expectedWarningRows);
    for (const index of expectedWarningRows) {
      assert.equal(sheet.rows[index + 5].getCell(startColumn + 1).font.bold, true);
      assert.equal(sheet.rows[index + 5].getCell(startColumn + 1).font.color.argb, 'FF9A3412');
    }
    assert.notEqual(sheet.rows[5].getCell(startColumn).fill.fgColor.argb, 'FFFFF3CD');
    assert.notEqual(sheet.rows[6].getCell(startColumn).fill.fgColor.argb, 'FFFFF3CD');
  }
});

test('A single category uses a vertical three-column table under its category heading', async () => {
  const app = setup([{ name: 'Gái TD1', stock: 12, category: 'Gái nút TD' }]);
  await app.run();
  const sheet = app.result().workbook.sheet;
  assert.equal(sheet.rows[0].values[0], 'BÁO CÁO TỒN KHO GỌN');
  assert.deepEqual(Array.from(sheet.rows[3].values), ['Gái nút TD']);
  assert.deepEqual(Array.from(sheet.rows[4].values), ['STT', 'TÊN SẢN PHẨM', 'TỒN KHO']);
  assert.deepEqual(Array.from(sheet.rows[5].values), [1, 'Gái TD1', 12]);
  assert.equal(sheet.rows[5].getCell(1).fill.fgColor.argb, 'FFFFF3CD');
  assert.equal(sheet.pageSetup.orientation, 'portrait');
});

test('Compact stock export reports an empty filtered result', async () => {
  const app = setup([]);
  await app.run();
  assert.equal(app.result().workbook, undefined);
  assert.equal(app.result().toast, 'Không có sản phẩm nào phù hợp điều kiện lọc.');
});

test('The three Excel actions are displayed beside the product filters', () => {
  const toolsStart = html.indexOf('<div class="product-tools');
  const filtersStart = html.indexOf('data-chip="all"', toolsStart);
  const actionsStart = html.indexOf('id="product-excel-actions"', filtersStart);
  const actionsEnd = html.indexOf('</div>', actionsStart);
  assert(toolsStart >= 0 && filtersStart > toolsStart && actionsStart > filtersStart && actionsEnd > actionsStart);
  const actions = html.slice(actionsStart, actionsEnd);
  assert.match(actions, /onclick="openExcelModal\(\)"/);
  assert.match(actions, /onclick="exportStockToExcel\(\)"/);
  assert.match(actions, /onclick="exportStockSummaryToExcel\(\)"/);
  assert.doesNotMatch(html.slice(toolsStart, filtersStart), /<summary[^>]*>Excel/);
});
