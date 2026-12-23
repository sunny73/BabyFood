// 当天详情：这一天的所有记录 + 这一天对应的月龄建议。
const store = require('../../utils/store');
const guard = require('../../utils/page-guard');
const session = require('../../utils/session');
const dateUtil = require('../../utils/date');
const advice = require('../../utils/advice');
const meat = require('../../utils/meat');

const MEAL_ORDER = ['早餐', '午餐', '晚餐', '加餐'];

Page({
    data: {
        authState: 'checking',
        date: '',
        dateLabel: '',
        familyId: null,
        baby: null,
        ageText: '',
        months: null,
        stage: null,
        daily: null,
        mealGroups: [],
        logs: [],
        meatSummary: [],
        loading: false,
        error: '',
    },

    onLoad(options) {
        const date = (options && options.date) || dateUtil.today();
        this.setData({
            date,
            dateLabel: dateUtil.monthDay(date) + ' 周' + dateUtil.weekdayLabel(date),
        });
    },

    async onShow() {
        const signed = await guard.requireSession(this);
        if (!signed) return;
        const context = await session.loadContext();
        if (!context.family) {
            wx.redirectTo({ url: '/pages/family/family' });
            return;
        }
        const baby = session.currentBaby();
        this.setData({ authState: 'signed-in', familyId: context.family.id, baby });
        this.applyBaby(baby);
        await this.loadLogs();
    },

    applyBaby(baby) {
        if (!baby) {
            this.setData({ ageText: '', months: null, stage: null, daily: null });
            return;
        }
        const age = dateUtil.ageOf(baby.birthday, this.data.date);
        const months = age ? age.months : 0;
        const stage = advice.stageForMonth(months);
        this.setData({
            ageText: dateUtil.ageText(baby.birthday, this.data.date),
            months,
            stage,
            daily: advice.dailyAdvice(stage, this.data.date, months),
        });
    },

    async loadLogs() {
        this.setData({ loading: true, error: '' });
        const result = await store.listLogsInRange(this.data.familyId, this.data.date, this.data.date);
        this.setData({ loading: false });
        if (result.error) {
            this.setData({ error: result.error.message || '加载失败，请重试' });
            return;
        }
        const recipes = await store.listRecipes(this.data.familyId);
        const recipeMap = meat.buildRecipeMap(recipes.error ? [] : (recipes.data || []));
        const logs = (result.data || []).map(item => {
            const meats = meat.meatsOfLog(item, recipeMap);
            return Object.assign({}, item, { meats });
        });
        this.setData({
            logs,
            meatSummary: meat.summarize(logs),
            mealGroups: MEAL_ORDER.map(type => ({
                type,
                items: logs.filter(item => item.meal_type === type),
            })),
        });
    },

    onRetry() {
        this.loadLogs();
    },

    goAddLog(event) {
        const meal = (event && event.currentTarget && event.currentTarget.dataset.meal) || '午餐';
        wx.navigateTo({ url: '/pages/log-edit/log-edit?date=' + this.data.date + '&meal=' + meal });
    },

    goEditLog(event) {
        wx.navigateTo({ url: '/pages/log-edit/log-edit?id=' + event.currentTarget.dataset.id });
    },

    goRecipe(event) {
        const id = event.currentTarget.dataset.id;
        if (id) wx.navigateTo({ url: '/pages/recipe-detail/recipe-detail?id=' + id });
    },

    goAdvice() {
        wx.navigateTo({ url: '/pages/advice/advice?months=' + (this.data.months === null ? '' : this.data.months) });
    },

    goLogin() {
        wx.navigateTo({ url: '/pages/login/login' });
    },
});
