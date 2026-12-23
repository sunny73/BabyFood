// 日历页：周视图与月历视图切换。
// 每一餐记录都能直接点进去编辑；全景上标出每天吃了什么肉，并给出区间肉类统计。
const store = require('../../utils/store');
const guard = require('../../utils/page-guard');
const session = require('../../utils/session');
const dateUtil = require('../../utils/date');
const meat = require('../../utils/meat');

const MEAL_ORDER = ['早餐', '午餐', '晚餐', '加餐'];

function mealRank(item) {
    const index = MEAL_ORDER.indexOf(item.meal_type);
    return index < 0 ? MEAL_ORDER.length : index;
}

Page({
    data: {
        authState: 'checking',
        familyId: null,
        view: 'week',
        anchor: '',
        rangeTitle: '',
        days: [],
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
            days: this.buildDays(view, from, to, logs),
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

    buildDays(view, from, to, logs) {
        const today = dateUtil.today();
        const byDate = {};
        logs.forEach(item => {
            if (!byDate[item.log_date]) byDate[item.log_date] = [];
            byDate[item.log_date].push(item);
        });
        const days = [];
        if (view === 'week') {
            for (let i = 0; i < 7; i += 1) {
                days.push(this.dayCell(dateUtil.addDays(from, i), byDate, today, false));
            }
            return days;
        }
        // 月视图按日期顺序排成两列卡片，不再补空白格
        let cursor = from;
        while (cursor <= to) {
            days.push(this.dayCell(cursor, byDate, today, true));
            cursor = dateUtil.addDays(cursor, 1);
        }
        return days;
    },

    dayCell(dateText, byDate, today, isMonthView) {
        const items = byDate[dateText] || [];
        const date = dateUtil.parseDate(dateText);
        const mealTypes = MEAL_ORDER.filter(type => items.some(item => item.meal_type === type));
        const meats = meat.unionMeats(items);
        const dayMeats = meat.summarize(items);
        // 右上角肉类标签：按「牛肉x2」这种形式展示，周视图最多 2 个，月视图 1 个
        const maxTags = isMonthView ? 1 : 2;
        const meatTags = dayMeats.slice(0, maxTags).map(item => ({
            label: item.label + 'x' + item.count,
            short: item.short,
        }));
        // 卡片里直接列出每餐菜名，点胶囊即可编辑；月视图每张卡片最多显示 2 条
        const maxMeals = isMonthView ? 2 : 6;
        const meals = items.slice(0, maxMeals).map(item => ({
            id: item.id,
            title: item.title,
            meal_type: item.meal_type,
            meats: item.meats || [],
        }));
        return {
            date: dateText,
            empty: false,
            day: date.getDate(),
            month: date.getMonth() + 1,
            weekday: '周' + dateUtil.weekdayLabel(dateText),
            isMonthStart: date.getDate() === 1,
            isToday: dateText === today,
            isFuture: dateText > today,
            count: items.length,
            mealTypes,
            meats,
            meatTags,
            meatMore: Math.max(0, dayMeats.length - maxTags),
            meals,
            mealMore: Math.max(0, items.length - maxMeals),
            isMonthView,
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
