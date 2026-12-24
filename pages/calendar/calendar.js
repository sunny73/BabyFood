// 日历页：周视图与月历视图切换。
// 每一餐记录都能直接点进去编辑；全景上标出每天吃了什么肉，并给出区间肉类统计。
const store = require('../../utils/store');
const guard = require('../../utils/page-guard');
const session = require('../../utils/session');
const dateUtil = require('../../utils/date');
const meat = require('../../utils/meat');
const nutrition = require('../../utils/nutrition');
const meals = require('../../utils/meals');

const MEAL_ORDER = meals.MEAL_TYPES;

function mealRank(item) {
    return meals.mealRank(item.meal_type);
}

Page({
    data: {
        authState: 'checking',
        familyId: null,
        view: 'week',
        anchor: '',
        rangeTitle: '',
        mealCols: meals.MEALS,
        weekRows: [],
        monthCells: [],
        monthOverview: null,
        selected: '',
        selectedLogs: [],
        selectedLabel: '',
        meatSummary: [],
        meatTotal: 0,
        loading: false,
        error: '',
        hasFamily: false,
        weekdays: ['一', '二', '三', '四', '五', '六', '日'],
    },

    async onShow() {
        const signed = await guard.requireSession(this);
        if (!signed) return;
        const context = await session.loadContext();
        if (!context.family) {
            this.setData({ authState: 'signed-in', hasFamily: false });
            return;
        }
        const anchor = this.data.anchor || dateUtil.today();
        this.setData({ authState: 'signed-in', hasFamily: true, familyId: context.family.id });
        await this.loadRecipeMap();
        await this.loadRange(anchor, this.data.view);
    },

    // 自建食谱的食材也要参与肉类识别，所以先取一份 id → 食谱 的映射。
    async loadRecipeMap() {
        const result = await store.listRecipes(this.data.familyId);
        this.recipeMap = meat.buildRecipeMap(result.error ? [] : (result.data || []));
    },

    // 给每条记录补上 meats（吃了什么肉）和 meatText（展示用文本）。
    decorate(logs) {
        return (logs || []).map(item => {
            const meats = meat.meatsOfLog(item, this.recipeMap);
            return Object.assign({}, item, {
                meats,
                meatText: meats.map(one => one.label).join('、'),
            });
        });
    },

    async loadRange(anchor, view) {
        const from = view === 'week' ? dateUtil.startOfWeek(anchor) : dateUtil.startOfMonth(anchor);
        const to = view === 'week' ? dateUtil.addDays(from, 6) : dateUtil.endOfMonth(anchor);
        this.setData({ loading: true, error: '', anchor, view });
        const result = await store.listLogsInRange(this.data.familyId, from, to);
        this.setData({ loading: false });
        if (result.error) {
            this.setData({ error: result.error.message || '加载失败，请重试' });
            return;
        }
        const logs = this.decorate(result.data || []).sort((a, b) => mealRank(a) - mealRank(b));
        this.rangeLogs = logs;
        const summary = meat.summarize(logs);
        this.setData({
            rangeTitle: this.titleOf(view, from, to),
            weekRows: this.buildWeekRows(from, logs),
            monthCells: this.buildMonthCells(from, to, logs),
            monthOverview: this.buildMonthOverview(from, to, logs),
            meatSummary: summary,
            meatTotal: summary.reduce((sum, item) => sum + item.count, 0),
        });
        this.selectDay(this.data.selected && this.inRange(this.data.selected, from, to) ? this.data.selected : anchor);
    },

    titleOf(view, from, to) {
        if (view === 'week') {
            return dateUtil.monthDay(from) + ' - ' + dateUtil.monthDay(to);
        }
        const date = dateUtil.parseDate(from);
        return date.getFullYear() + ' 年 ' + (date.getMonth() + 1) + ' 月';
    },

    inRange(text, from, to) {
        return text >= from && text <= to;
    },

    groupByDate(logs) {
        const byDate = {};
        (logs || []).forEach(item => {
            if (!byDate[item.log_date]) byDate[item.log_date] = [];
            byDate[item.log_date].push(item);
        });
        return byDate;
    },

    // 周视图：日期为行、餐次为列的矩阵，每格显示食物图标 + 菜名。
    buildWeekRows(from, logs) {
        const today = dateUtil.today();
        const byDate = this.groupByDate(logs);
        const rows = [];
        for (let i = 0; i < 7; i += 1) {
            const dateText = dateUtil.addDays(from, i);
            const date = dateUtil.parseDate(dateText);
            const dayLogs = byDate[dateText] || [];
            const cells = meals.MEALS.map(meal => {
                const items = dayLogs.filter(item => item.meal_type === meal.type);
                const first = items[0] || null;
                return {
                    meal: meal.type,
                    label: meal.label,
                    icon: meal.icon,
                    id: first ? first.id : '',
                    title: first ? first.title : '',
                    foodIcon: first ? meals.foodIcon(first.title) : '',
                    iconBg: first ? meals.iconBg(first.title) : '',
                    meatShorts: first && first.meats ? first.meats.slice(0, 2).map(one => one.short) : [],
                    more: Math.max(0, items.length - 1),
                };
            });
            rows.push({
                date: dateText,
                day: date.getDate(),
                month: date.getMonth() + 1,
                weekday: '周' + dateUtil.weekdayLabel(dateText),
                isToday: dateText === today,
                isFuture: dateText > today,
                cells,
            });
        }
        return rows;
    },

    // 月视图：标准 7 列月历，周一开头，记录日加橙点。
    buildMonthCells(from, to, logs) {
        const today = dateUtil.today();
        const byDate = this.groupByDate(logs);
        const firstWeekday = dateUtil.parseDate(from).getDay();
        const leading = firstWeekday === 0 ? 6 : firstWeekday - 1;
        const cells = [];
        for (let i = 0; i < leading; i += 1) {
            cells.push({ key: 'empty-' + i, empty: true });
        }
        let cursor = from;
        while (cursor <= to) {
            const date = dateUtil.parseDate(cursor);
            const dayLogs = byDate[cursor] || [];
            const shorts = meat.summarize(dayLogs).slice(0, 2).map(one => one.short);
            cells.push({
                key: cursor,
                date: cursor,
                day: date.getDate(),
                empty: false,
                count: dayLogs.length,
                meatShorts: shorts,
                isToday: cursor === today,
                isFuture: cursor > today,
            });
            cursor = dateUtil.addDays(cursor, 1);
        }
        return cells;
    },

    // 本月概览：记录天数、食材种类、主要肉类次数。
    buildMonthOverview(from, to, logs) {
        const days = {};
        const foodNames = {};
        (logs || []).forEach(item => {
            days[item.log_date] = true;
            nutrition.foodsOfLog(item, this.recipeMap).forEach(food => {
                foodNames[food.name] = true;
            });
        });
        const meatTop = meat.summarize(logs).slice(0, 3).map(item => ({
            label: item.label,
            short: item.short,
            count: item.count,
            icon: meals.foodIcon(item.label),
            iconBg: meals.iconBg(item.label),
        }));
        return {
            recordedDays: Object.keys(days).length,
            foodCount: Object.keys(foodNames).length,
            meatTop,
        };
    },

    // 选中某一天：从已加载的区间数据里取当天记录，不再单独发请求。
    selectDay(dateText) {
        const logs = (this.rangeLogs || []).filter(item => item.log_date === dateText);
        this.setData({
            selected: dateText,
            selectedLabel: dateUtil.monthDay(dateText) + ' 周' + dateUtil.weekdayLabel(dateText),
            selectedLogs: logs,
        });
    },

    onDayTap(event) {
        const dateText = event.currentTarget.dataset.date;
        if (!dateText) return;
        this.selectDay(dateText);
    },

    onSwitchView(event) {
        const view = event.currentTarget.dataset.view;
        if (view === this.data.view) return;
        this.loadRange(this.data.anchor, view);
    },

    onPrev() {
        const next = this.data.view === 'week'
            ? dateUtil.addDays(this.data.anchor, -7)
            : this.shiftMonth(this.data.anchor, -1);
        this.loadRange(next, this.data.view);
    },

    onNext() {
        const next = this.data.view === 'week'
            ? dateUtil.addDays(this.data.anchor, 7)
            : this.shiftMonth(this.data.anchor, 1);
        this.loadRange(next, this.data.view);
    },

    shiftMonth(text, delta) {
        const date = dateUtil.parseDate(text);
        date.setDate(1);
        date.setMonth(date.getMonth() + delta);
        return dateUtil.formatDate(date);
    },

    onToday() {
        this.loadRange(dateUtil.today(), this.data.view);
    },

    onRetry() {
        this.loadRange(this.data.anchor, this.data.view);
    },

    // 点周矩阵格子：有记录就编辑，空格就新增该餐次
    goEditCell(event) {
        const ds = event.currentTarget.dataset;
        if (ds.id) {
            wx.navigateTo({ url: '/pages/log-edit/log-edit?id=' + ds.id });
        } else if (ds.date && ds.meal) {
            wx.navigateTo({ url: '/pages/log-edit/log-edit?date=' + ds.date + '&meal=' + ds.meal });
        }
    },

    // 点某一条记录 → 进入编辑页
    goEditLog(event) {
        const id = event.currentTarget.dataset.id;
        if (!id) return;
        wx.navigateTo({ url: '/pages/log-edit/log-edit?id=' + id });
    },

    goDayDetail() {
        if (!this.data.selected) return;
        wx.navigateTo({ url: '/pages/day-detail/day-detail?date=' + this.data.selected });
    },

    goAddLog() {
        if (!this.data.selected) return;
        wx.navigateTo({ url: '/pages/log-edit/log-edit?date=' + this.data.selected });
    },

    // 周总结 / 月总结：跟着当前视图走
    goSummary() {
        wx.navigateTo({
            url: '/pages/summary/summary?view=' + this.data.view + '&date=' + (this.data.anchor || dateUtil.today()),
        });
    },

    goFamily() {
        wx.navigateTo({ url: '/pages/family/family' });
    },

    goLogin() {
        wx.navigateTo({ url: '/pages/login/login' });
    },
});
