// 周总结 / 月总结：这段时间吃得怎么样、营养是否全面、有没有偏食。
const store = require('../../utils/store');
const guard = require('../../utils/page-guard');
const session = require('../../utils/session');
const dateUtil = require('../../utils/date');
const advice = require('../../utils/advice');
const meat = require('../../utils/meat');
const nutrition = require('../../utils/nutrition');
const meals = require('../../utils/meals');

const GROUP_STYLE = {
    grain: { label: '谷物', icon: '🌾', color: '#5aa9ff' },
    veg: { label: '蔬菜', icon: '🥦', color: '#4ecb8a' },
    fruit: { label: '水果', icon: '🍎', color: '#ff7aa2' },
    protein: { label: '肉类', icon: '🥩', color: '#ff9f43' },
    soy: { label: '豆制品', icon: '🥛', color: '#f5c451' },
    dairy: { label: '奶类', icon: '🥛', color: '#8ecae6' },
};

const SEG_CLASS = {
    breakfast: 'seg-breakfast',
    lunch: 'seg-lunch',
    snack: 'seg-snack',
    dinner: 'seg-dinner',
};

Page({
    data: {
        authState: 'checking',
        familyId: null,
        hasFamily: false,
        view: 'week',
        anchor: '',
        rangeTitle: '',
        report: null,
        charts: null,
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

        const charts = await this.buildCharts(this.data.familyId, result.data || [], from, to, view);
        this.setData({
            rangeTitle: this.titleOf(view, from, to),
            report,
            charts,
        });
    },

    // 图表数据：每日餐次堆叠柱、食材分布横条、本期新食材。
    async buildCharts(familyId, logs, from, to, view) {
        const buckets = [];
        if (view === 'week') {
            for (let i = 0; i < 7; i += 1) {
                const date = dateUtil.addDays(from, i);
                buckets.push({
                    label: '周' + dateUtil.weekdayLabel(date),
                    match: d => d === date,
                });
            }
        } else {
            const daysInMonth = dateUtil.parseDate(to).getDate();
            for (let w = 0; w < 5; w += 1) {
                const start = w * 7 + 1;
                const end = Math.min(start + 6, daysInMonth);
                if (start > daysInMonth) break;
                buckets.push({
                    label: '第' + (w + 1) + '周',
                    match: d => {
                        const day = parseInt(d.slice(8, 10), 10);
                        return day >= start && day <= end;
                    },
                });
            }
        }
        let maxTotal = 1;
        const cols = buckets.map(bucket => {
            const counts = {};
            let total = 0;
            meals.MEALS.forEach(meal => { counts[meal.type] = 0; });
            logs.forEach(item => {
                if (bucket.match(item.log_date)) {
                    counts[item.meal_type] = (counts[item.meal_type] || 0) + 1;
                    total += 1;
                }
            });
            if (total > maxTotal) maxTotal = total;
            return {
                label: bucket.label,
                total,
                segs: meals.MEALS.map(meal => {
                    const h = Math.round((counts[meal.type] / maxTotal) * 100);
                    return {
                        cls: SEG_CLASS[meal.theme],
                        h: h > 0 ? Math.max(6, h) : 0,
                    };
                }),
            };
        });

        // 食材分布：按类别统计出现次数
        const groupCounts = {};
        let groupTotal = 0;
        logs.forEach(item => {
            nutrition.foodsOfLog(item, this.recipeMap).forEach(food => {
                groupCounts[food.group] = (groupCounts[food.group] || 0) + 1;
                groupTotal += 1;
            });
        });
        const distribution = Object.keys(groupCounts)
            .map(key => {
                const style = GROUP_STYLE[key] || { label: nutrition.GROUP_LABEL[key] || key, icon: '🍽️', color: '#8a94a6' };
                return {
                    key,
                    label: style.label,
                    icon: style.icon,
                    color: style.color,
                    count: groupCounts[key],
                    pct: groupTotal > 0 ? Math.round((groupCounts[key] / groupTotal) * 100) : 0,
                };
            })
            .sort((a, b) => b.count - a.count);

        // 本期新食材：与上一周期对比
        const currentFoods = {};
        logs.forEach(item => {
            nutrition.foodsOfLog(item, this.recipeMap).forEach(food => { currentFoods[food.name] = true; });
        });
        const prevFrom = view === 'week'
            ? dateUtil.addDays(from, -7)
            : (() => {
                const date = dateUtil.parseDate(from);
                date.setMonth(date.getMonth() - 1);
                return dateUtil.formatDate(date);
            })();
        const prevTo = dateUtil.addDays(from, -1);
        const prevLogs = await store.listLogsInRange(familyId, prevFrom, prevTo);
        const prevFoods = {};
        (prevLogs.error ? [] : (prevLogs.data || [])).forEach(item => {
            nutrition.foodsOfLog(item, this.recipeMap).forEach(food => { prevFoods[food.name] = true; });
        });
        const newFoods = Object.keys(currentFoods)
            .filter(name => !prevFoods[name])
            .slice(0, 6)
            .map(name => ({ name, icon: meals.foodIcon(name), iconBg: meals.iconBg(name) }));

        return {
            cols,
            distribution,
            newFoods,
            newFoodTitle: view === 'week' ? '本周新食材' : '本月新食材',
        };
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
