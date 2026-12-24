// 首页：今天的辅食建议 + 今天吃了什么。
const store = require('../../utils/store');
const guard = require('../../utils/page-guard');
const session = require('../../utils/session');
const dateUtil = require('../../utils/date');
const advice = require('../../utils/advice');
const meals = require('../../utils/meals');

const MEAL_ORDER = meals.MEAL_TYPES;

Page({
    data: {
        authState: 'checking',
        today: '',
        todayLabel: '',
        familyId: null,
        baby: null,
        ageText: '',
        months: null,
        stage: null,
        daily: null,
        logs: [],
        mealGroups: [],
        loading: false,
        error: '',
        hasFamily: false,
        hasBaby: false,
    },

    async onShow() {
        const signed = await guard.requireSession(this);
        if (!signed) return;
        const context = await session.loadContext();
        if (!context.family) {
            this.setData({ authState: 'signed-in', hasFamily: false, hasBaby: false });
            return;
        }
        const baby = session.currentBaby();
        const today = dateUtil.today();
        this.setData({
            authState: 'signed-in',
            hasFamily: true,
            hasBaby: !!baby,
            familyId: context.family.id,
            baby,
            today,
            todayLabel: dateUtil.monthDay(today) + ' 周' + dateUtil.weekdayLabel(today),
        });
        this.applyBaby(baby, today);
        await this.loadLogs();
    },

    applyBaby(baby, today) {
        if (!baby) {
            this.setData({ ageText: '', months: null, stage: null, daily: null });
            return;
        }
        const age = dateUtil.ageOf(baby.birthday, today);
        const months = age ? age.months : 0;
        const stage = advice.stageForMonth(months);
        this.setData({
            ageText: dateUtil.ageText(baby.birthday, today),
            months,
            stage,
            daily: advice.dailyAdvice(stage, today, months),
        });
    },

    async loadLogs() {
        if (!this.data.familyId) return;
        this.setData({ loading: true, error: '' });
        const result = await store.listLogsInRange(this.data.familyId, this.data.today, this.data.today);
        this.setData({ loading: false });
        if (result.error) {
            this.setData({ error: result.error.message || '加载失败，请重试' });
            return;
        }
        const logs = result.data || [];
        this.setData({ logs, mealGroups: this.groupLogs(logs) });
    },

    groupLogs(logs) {
        return meals.MEALS.map(meal => {
            const items = logs
                .filter(item => item.meal_type === meal.type)
                .map(item => Object.assign({}, item, {
                    foodIcon: meals.foodIcon(item.title),
                    iconBg: meals.iconBg(item.title),
                }));
            return {
                type: meal.type,
                label: meal.label,
                icon: meal.icon,
                theme: meal.theme,
                items,
            };
        });
    },

    onRetry() {
        this.loadLogs();
    },

    goAddLog(event) {
        const meal = (event && event.currentTarget && event.currentTarget.dataset.meal) || '午餐';
        wx.navigateTo({ url: '/pages/log-edit/log-edit?date=' + this.data.today + '&meal=' + meal });
    },

    goEditLog(event) {
        const id = event.currentTarget.dataset.id;
        wx.navigateTo({ url: '/pages/log-edit/log-edit?id=' + id });
    },

    goRecipe(event) {
        const id = event.currentTarget.dataset.id;
        const builtin = event.currentTarget.dataset.builtin === 'true';
        if (builtin) {
            wx.navigateTo({ url: '/pages/recipe-detail/recipe-detail?builtin=' + id });
        } else if (id) {
            wx.navigateTo({ url: '/pages/recipe-detail/recipe-detail?id=' + id });
        }
    },

    goAdvice() {
        wx.navigateTo({ url: '/pages/advice/advice' });
    },

    goBaby() {
        wx.navigateTo({ url: '/pages/baby/baby' });
    },

    goFamily() {
        wx.navigateTo({ url: '/pages/family/family' });
    },

    goLogin() {
        wx.navigateTo({ url: '/pages/login/login' });
    },

    goCalendar() {
        wx.switchTab({ url: '/pages/calendar/calendar' });
    },

    goSummary() {
        wx.navigateTo({ url: '/pages/summary/summary?view=week&date=' + (this.data.today || dateUtil.today()) });
    },
});
