// 周总结 / 月总结：这段时间吃得怎么样、营养是否全面、有没有偏食。
const store = require('../../utils/store');
const guard = require('../../utils/page-guard');
const session = require('../../utils/session');
const dateUtil = require('../../utils/date');
const advice = require('../../utils/advice');
const meat = require('../../utils/meat');
const nutrition = require('../../utils/nutrition');

Page({
    data: {
        authState: 'checking',
        familyId: null,
        hasFamily: false,
        view: 'week',
        anchor: '',
        rangeTitle: '',
        report: null,
        loading: false,
        error: '',
    },

    onLoad(options) {
        const opt = options || {};
        const view = opt.view === 'month' ? 'month' : 'week';
        this.setData({
            view,
            anchor: opt.date || dateUtil.today(),
        });
    },

    async onShow() {
        const signed = await guard.requireSession(this);
        if (!signed) return;
        const context = await session.loadContext();
        if (!context.family) {
            this.setData({ authState: 'signed-in', hasFamily: false });
            return;
        }
        this.setData({ authState: 'signed-in', hasFamily: true, familyId: context.family.id });
        await this.loadReport();
    },

    async loadReport() {
        const anchor = this.data.anchor || dateUtil.today();
        const view = this.data.view;
        const from = view === 'week' ? dateUtil.startOfWeek(anchor) : dateUtil.startOfMonth(anchor);
        const to = view === 'week' ? dateUtil.addDays(from, 6) : dateUtil.endOfMonth(anchor);

        this.setData({ loading: true, error: '', anchor, view });
        const result = await store.listLogsInRange(this.data.familyId, from, to);
        this.setData({ loading: false });
        if (result.error) {
            this.setData({ error: result.error.message || '加载失败，请重试' });
            return;
        }

        const recipes = await store.listRecipes(this.data.familyId);
        const recipeMap = meat.buildRecipeMap(recipes.error ? [] : (recipes.data || []));

        const baby = session.currentBaby();
        const age = baby ? dateUtil.ageOf(baby.birthday, to) : null;
        const months = age ? age.months : null;
        const stage = advice.stageForMonth(months === null ? 0 : months);

        const report = nutrition.analyze({
            logs: result.data || [],
            recipeMap,
            from,
            to,
            months,
            stageKey: stage.key,
            today: dateUtil.today(),
        });

        // 页面展示用的加工
        report.stageTitle = stage.title;
        report.ageLabel = baby ? baby.name + ' · ' + dateUtil.ageText(baby.birthday, to) : '还没有宝宝档案';
        report.groups = report.groups.map(item => Object.assign({}, item, {
            barWidth: Math.max(0, Math.min(100, item.need > 0 ? Math.round((item.meals / item.need) * 100) : (item.meals > 0 ? 100 : 0))),
        }));
        report.ironBar = report.iron.need > 0
            ? Math.max(0, Math.min(100, Math.round((report.iron.meals / report.iron.need) * 100)))
            : (report.iron.meals > 0 ? 100 : 0);
        report.varietyBar = report.variety.target > 0
            ? Math.max(0, Math.min(100, Math.round(report.variety.ratio * 100)))
            : 0;

        this.setData({
            rangeTitle: this.titleOf(view, from, to),
            report,
        });
    },

    titleOf(view, from, to) {
        if (view === 'week') {
            return dateUtil.monthDay(from) + ' - ' + dateUtil.monthDay(to);
        }
        const date = dateUtil.parseDate(from);
        return date.getFullYear() + ' 年 ' + (date.getMonth() + 1) + ' 月';
    },

    onSwitchView(event) {
        const view = event.currentTarget.dataset.view;
        if (view === this.data.view) return;
        this.setData({ view });
        this.loadReport();
    },

    onPrev() {
        const next = this.data.view === 'week'
            ? dateUtil.addDays(this.data.anchor, -7)
            : this.shiftMonth(this.data.anchor, -1);
        this.setData({ anchor: next });
        this.loadReport();
    },

    onNext() {
        const next = this.data.view === 'week'
            ? dateUtil.addDays(this.data.anchor, 7)
            : this.shiftMonth(this.data.anchor, 1);
        this.setData({ anchor: next });
        this.loadReport();
    },

    shiftMonth(text, delta) {
        const date = dateUtil.parseDate(text);
        date.setDate(1);
        date.setMonth(date.getMonth() + delta);
        return dateUtil.formatDate(date);
    },

    onToday() {
        this.setData({ anchor: dateUtil.today() });
        this.loadReport();
    },

    onRetry() {
        this.loadReport();
    },

    goFamily() {
        wx.navigateTo({ url: '/pages/family/family' });
    },

    goLogin() {
        wx.navigateTo({ url: '/pages/login/login' });
    },

    goBaby() {
        wx.navigateTo({ url: '/pages/baby/baby' });
    },

    goCalendar() {
        wx.switchTab({ url: '/pages/calendar/calendar' });
    },
});
