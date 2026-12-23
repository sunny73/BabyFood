// 记录一餐：可从食谱库选，也可直接手写菜名。手写的新菜名可以顺手存进食谱库。
const store = require('../../utils/store');
const guard = require('../../utils/page-guard');
const session = require('../../utils/session');
const dateUtil = require('../../utils/date');
const builtin = require('../../utils/recipes-builtin');

const MEAL_TYPES = ['早餐', '午餐', '晚餐', '加餐'];
const REACTIONS = ['很爱吃', '吃了一些', '不爱吃', '过敏'];

Page({
    data: {
        authState: 'checking',
        familyId: null,
        babyId: null,
        logId: null,
        isEdit: false,
        logDate: '',
        mealType: '午餐',
        title: '',
        amount: '',
        reaction: '',
        note: '',
        recipeId: null,
        recipeSource: '',
        mealTypes: MEAL_TYPES,
        reactions: REACTIONS,
        showPicker: false,
        pickerTab: 'builtin',
        builtinRecipes: [],
        customRecipes: [],
        months: null,
        saveAsRecipe: false,
        saving: false,
        deleting: false,
        error: '',
        today: '',
    },

    onLoad(options) {
        const opt = options || {};
        this.setData({
            today: dateUtil.today(),
            logDate: opt.date || dateUtil.today(),
            mealType: MEAL_TYPES.indexOf(opt.meal) >= 0 ? opt.meal : '午餐',
            logId: opt.id ? Number(opt.id) : null,
            isEdit: !!opt.id,
            title: opt.title ? decodeURIComponent(opt.title) : '',
            recipeId: opt.recipeId ? Number(opt.recipeId) : null,
            recipeSource: opt.recipeId ? 'custom' : '',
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
        const months = baby ? (dateUtil.ageOf(baby.birthday, this.data.logDate) || { months: 0 }).months : null;
        this.setData({
            authState: 'signed-in',
            familyId: context.family.id,
            babyId: baby ? baby.id : null,
            months,
        });
        await this.loadRecipeOptions();
        if (this.data.isEdit) await this.loadLog();
    },

    async loadRecipeOptions() {
        const result = await store.listRecipes(this.data.familyId);
        const custom = result.error ? [] : (result.data || []);
        const list = builtin.BUILTIN_RECIPES.map(item => ({
            id: item.id,
            title: item.title,
            category: item.category,
            min_month: item.min_month,
            max_month: item.max_month,
            fits: builtin.fitsMonth(item, this.data.months),
        }));
        this.setData({
            builtinRecipes: list,
            customRecipes: custom.map(item => ({
                id: item.id,
                title: item.title,
                category: item.category,
                min_month: item.min_month,
                max_month: item.max_month,
                fits: builtin.fitsMonth(item, this.data.months),
            })),
        });
    },

    async loadLog() {
        const result = await store.getLog(this.data.logId);
        if (result.error) {
            this.setData({ error: result.error.message || '加载失败' });
            return;
        }
        const log = result.data;
        if (!log) {
            this.setData({ error: '这条记录不存在或已被删除' });
            return;
        }
        this.setData({
            logDate: log.log_date,
            mealType: log.meal_type || '午餐',
            title: log.title || '',
            amount: log.amount || '',
            reaction: log.reaction || '',
            note: log.note || '',
            recipeId: log.recipe_id,
            recipeSource: log.recipe_id ? 'custom' : '',
        });
    },

    onDateChange(event) {
        this.setData({ logDate: event.detail.value });
    },

    onMealTap(event) {
        this.setData({ mealType: event.currentTarget.dataset.value });
    },

    onReactionTap(event) {
        const value = event.currentTarget.dataset.value;
        this.setData({ reaction: this.data.reaction === value ? '' : value });
    },

    onTitleInput(event) {
        this.setData({ title: event.detail.value, error: '', recipeId: null, recipeSource: '' });
    },

    onAmountInput(event) {
        this.setData({ amount: event.detail.value });
    },

    onNoteInput(event) {
        this.setData({ note: event.detail.value });
    },

    openPicker() {
        this.setData({ showPicker: true });
    },

    closePicker() {
        this.setData({ showPicker: false });
    },

    onPickerTab(event) {
        this.setData({ pickerTab: event.currentTarget.dataset.tab });
    },

    onPickRecipe(event) {
        const dataset = event.currentTarget.dataset;
        this.setData({
            title: dataset.title,
            recipeId: dataset.source === 'custom' ? Number(dataset.id) : null,
            recipeSource: dataset.source,
            showPicker: false,
            error: '',
            saveAsRecipe: false,
        });
    },

    onToggleSaveAsRecipe() {
        this.setData({ saveAsRecipe: !this.data.saveAsRecipe });
    },

    async onSave() {
        const title = (this.data.title || '').trim();
        if (title === '') {
            this.setData({ error: '请填写这一餐吃了什么' });
            return;
        }
        if (!this.data.logDate) {
            this.setData({ error: '请选择日期' });
            return;
        }
        this.setData({ saving: true, error: '' });

        let recipeId = this.data.recipeId;
        // 手写的新菜名且勾了「存进食谱库」：先建食谱，成功后再写记录
        if (this.data.saveAsRecipe && !recipeId) {
            const created = await store.createRecipe({
                family_id: this.data.familyId,
                title,
                category: '其他',
            });
            if (created.error) {
                this.setData({ saving: false, error: created.error.message || '保存食谱失败，请重试' });
                return;
            }
            recipeId = created.data ? created.data.id : null;
        }

        const payload = {
            log_date: this.data.logDate,
            meal_type: this.data.mealType,
            baby_id: this.data.babyId,
            recipe_id: recipeId,
            title,
            amount: this.data.amount,
            reaction: this.data.reaction,
            note: this.data.note,
        };

        const result = this.data.isEdit
            ? await store.updateLog(this.data.logId, payload)
            : await store.createLog({ family_id: this.data.familyId, ...payload });
        this.setData({ saving: false });
        if (result.error) {
            this.setData({ error: result.error.message || '保存失败，请重试' });
            return;
        }
        wx.showToast({ title: '已保存', icon: 'success' });
        setTimeout(() => wx.navigateBack(), 500);
    },

    async onDelete() {
        if (!this.data.isEdit) return;
        const confirmed = await new Promise(resolve => {
            wx.showModal({
                title: '删除这条记录',
                content: '删除后无法恢复，确定吗？',
                confirmColor: '#e5484d',
                success: res => resolve(!!res.confirm),
                fail: () => resolve(false),
            });
        });
        if (!confirmed) return;
        this.setData({ deleting: true, error: '' });
        const result = await store.removeLog(this.data.logId);
        this.setData({ deleting: false });
        if (result.error) {
            this.setData({ error: result.error.message || '删除失败，请重试' });
            return;
        }
        wx.showToast({ title: '已删除', icon: 'success' });
        setTimeout(() => wx.navigateBack(), 500);
    },

    goLogin() {
        wx.navigateTo({ url: '/pages/login/login' });
    },
});
