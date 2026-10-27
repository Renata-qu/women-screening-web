# Bug修复说明

## 修复的Bug

### Bug 4: 首页点击记录无法跳转
**问题**: 在首页点击一条记录，无法跳转到相应的record页面

**原因**: `getAllRecords()` 函数在排序时，当记录的 `created` 字段缺失，`new Date(undefined)` 会返回 `Invalid Date`，导致排序结果不稳定（返回 NaN），进而导致 `state.records` 和 `state.filteredRecords` 的数据不一致

**修复**: 修改 `app.js` 中的 `getAllRecords` 函数，使用条件表达式确保即使 `created` 字段缺失也能正确排序：
```javascript
function getAllRecords() {
    const savedRecords = loadSavedRecords();
    return savedRecords.sort((a, b) => {
        const dateA = a.created ? new Date(a.created) : new Date(0);
        const dateB = b.created ? new Date(b.created) : new Date(0);
        return dateB - dateA;
    });
}
```

### Bug 5: Logout按钮功能无法实现
**问题**: 在首页点击Logout按钮，无法登出并跳转回登录页面

**原因**: 虽然 `app.js` 中有 logout 按钮的事件监听器代码，但可能因为页面加载顺序或其他原因导致事件绑定失败

**修复**: 在 `index.html` 的 logout 链接上直接添加 onclick 事件处理器，确保 logout 功能能正常工作：
```html
<a href="#" class="nav-item logout" id="nav-logout" onclick="handleLogout(); return false;">
    <svg ...></svg>
    Logout
</a>
```

### Bug 6: 首页点击记录跳转到编辑页面后显示 "Error record not found"
**问题**: 在首页点击一条记录，跳转到 new-record.html 后显示 "Error record not found. redirecting to..."

**原因**: `app.js` 中的 `loadSavedRecords()` 函数有一个过于严格的过滤条件：
```javascript
const validRecords = records.filter(r => r && r.id && r.name && typeof r.id === 'string');
```
这个条件要求 `r.name` 必须为真值（truthy）。但是 `new-record.js` 中的 `saveRecordToStorage()` 函数在保存记录时，如果 `familyName` 和 `givenName` 都为空，`name` 会被设置为空字符串 `''`。空字符串在 JavaScript 中是 falsy 值，导致这些记录被错误地过滤掉，从而在 `state.records` 中找不到对应的记录。

**修复**: 修改 `app.js` 中的 `loadSavedRecords()` 函数，只检查 `r.id` 是否存在，不再强制要求 `r.name` 必须为真值：
```javascript
const validRecords = records.filter(r => r && r.id && typeof r.id === 'string');
```

---

## 之前的Bug修复

### Bug 1: 日期显示问题 (yyyy/mm/日)
**问题**: 数据库中存储的日期格式正确（如"2026-04-29"），但在UI中显示为"yyyy/mm/日"

**原因**: `formatDate`函数在解析日期时可能存在时区问题，导致日期组件提取错误

**修复**: 修改`app.js`中的`formatDate`函数，使用本地时间解析日期字符串，避免时区偏移导致的日期错误
```javascript
function formatDate(dateStr) {
    if (!dateStr) return '';
    // 使用本地时间解析，避免时区问题
    const parts = dateStr.split('-');
    if (parts.length === 3) {
        const year = parseInt(parts[0]);
        const month = parseInt(parts[1]) - 1; // 月份从0开始
        const day = parseInt(parts[2]);
        const date = new Date(year, month, day);
        const formattedYear = date.getFullYear();
        const formattedMonth = String(date.getMonth() + 1).padStart(2, '0');
        const formattedDay = String(date.getDate()).padStart(2, '0');
        return `${formattedYear}/${formattedMonth}/${formattedDay}`;
    }
    // 其他格式的后备处理
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}/${month}/${day}`;
}
```

### Bug 2: Basic页面的Facility筛选器不工作
**问题**: 在首页使用Facility筛选时，无法正确筛选记录

**原因**: 
- `record.hospital`存储的是机构ID（如"HF-001"）
- 但筛选下拉框的值是显示名称（如"Hospital Name (Region, Country)"）
- 比较时两者永远不匹配

**修复**: 修改`app.js`中的`loadFilterOptions`函数，将下拉框的值设置为机构ID而不是显示名称
```javascript
facilityMap.forEach((displayName, facilityId) => {
    const option = document.createElement('option');
    option.value = facilityId;  // 使用ID作为值
    option.textContent = displayName;
    facilitySelect.appendChild(option);
});
```

### Bug 3: 首页点击记录跳转问题
**问题**: 在首页信息展示区域，点击一条信息进行编辑或查看时，跳转行为可能不符合预期

**修复**: 修改`app.js`中的表格行点击处理逻辑，使其在点击时根据记录状态自动跳转到正确的页面：
- 进行中的记录 → 编辑模式 (`new-record.html?edit={id}`)
- 已完成的记录 → 查看模式 (`new-record.html?view={id}`)

修改前的代码：
```javascript
// 总是跳转到查看模式
viewRecord(row.dataset.id);
```

修改后的代码：
```javascript
// 根据记录状态跳转到编辑或查看页面
editRecord(row.dataset.id);
```

## 测试步骤

### 测试Bug 1修复 (日期显示)
1. 打开应用，进入"New Record"页面
2. 填写一条记录，在HPV Screening部分填写日期（如Sample Date和Result Date）
3. 保存记录
4. 在首页找到该记录，点击"View"按钮查看
5. 确认日期正确显示为"2026/04/29"格式，而不是"yyyy/mm/日"

### 测试Bug 2修复 (Facility筛选)
1. 在首页，找到Facility筛选下拉框
2. 选择一个机构
3. 点击"Apply Filters"按钮
4. 确认表格只显示该机构的记录

### 测试Bug 3修复 (首页跳转)
1. 在首页，找到一条"in-progress"状态的记录
2. 点击该记录的行（不是按钮）
3. 确认跳转到编辑页面（URL中有`?edit=`）
4. 找到一条"completed"状态的记录
5. 点击该记录的行
6. 确认跳转到查看页面（URL中有`?view=`，且表单为只读模式）

## 其他说明

- 如果日期显示问题仍然存在，请检查浏览器控制台是否有错误，并提供具体的错误信息和截图
- 如果筛选器仍然不工作，请检查：
  1. `localStorage`中存储的记录的`hospital`字段值
  2. 设置页面中配置的机构信息是否正确
- 如果跳转行为不符合预期，请详细描述期望的行为

## 文件修改清单
- `app.js`: 
  - 修复`formatDate`函数 (约第68-74行)
  - 修复`loadFilterOptions`函数 (约第275-279行)
  - 修复表格行点击处理逻辑 (约第413-419行)
