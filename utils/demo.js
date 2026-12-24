// 演示模式：跳过微信登录与云端读写，用一份内存里的假数据把全部页面渲染出来。
// 只用于预览界面效果；正式使用前必须把 DEMO_MODE 改成 false（见文件末尾说明）。
//
// 开启后：
//   - utils/store.js 改为导出本模块的内存数据层，不碰云端
//   - utils/page-guard.js 直接返回假会话，不走 cloud.auth
//   - 页面代码一行都不用改
//
// 数据保存在内存里，新增/修改/删除只在本次运行内有效，关掉小程序就还原。

const dateUtil = require('./date');

// ───────────────────────── 开关 ─────────────────────────
// true  = 演示模式（预览界面用，不联网、不登录）
// false = 正式模式（走微信登录 + 云端数据库）
const DEMO_MODE = false;

const FAMILY_ID = 1;
const BABY_ID = 1;
const USER_ID = 'demo-user';

const now = new Date();
const isoNow = now.toISOString();

// 宝宝生日固定为「今天往前 8 个月」，保证任何时候打开都是 8 月龄左右
function monthsAgo(months) {
    const d = new Date(now.getFullYear(), now.getMonth() - months, now.getDate());
    return dateUtil.formatDate(d);
}

const state = {
    user: { id: USER_ID, name: '英', email: 'demo@example.com' },

    families: [
        {
            id: FAMILY_ID,
            owner_id: USER_ID,
            name: '小满家',
            invite_code: 'DEMO2026',
            created_at: isoNow,
        },
    ],

    members: [
        { id: 1, family_id: FAMILY_ID, owner_id: USER_ID, owner_name: '英', created_at: isoNow },
        { id: 2, family_id: FAMILY_ID, owner_id: 'demo-user-2', owner_name: '队友', created_at: isoNow },
    ],

    babies: [
        {
            id: BABY_ID,
            family_id: FAMILY_ID,
            name: '小满',
            birthday: monthsAgo(8),
            gender: '女',
            allergies: '无',
            note: '爱吃南瓜和蛋黄，不爱喝白水',
            created_at: isoNow,
        },
    ],

    recipes: [
        {
            id: 9001,
            family_id: FAMILY_ID,
            title: '外婆的南瓜小米粥',
            category: '主食',
            min_month: 7,
            max_month: 18,
            ingredients: '贝贝南瓜 60g\n黄小米 20g\n水 适量',
            steps: '1. 小米淘洗干净，泡 20 分钟\n2. 南瓜去皮去瓤，切小块\n3. 一起下锅加水，大火煮开转小火 25 分钟\n4. 用勺背把南瓜压碎，拌匀即可',
            tips: '南瓜自带甜味，不用加糖。稠度可以按宝宝月龄调，8 月龄建议能挂勺。',
            duration_min: 30,
            created_at: isoNow,
        },
        {
            id: 9002,
            family_id: FAMILY_ID,
            title: '牛肉胡萝卜碎面',
            category: '肉禽',
            min_month: 8,
            max_month: 24,
            ingredients: '牛里脊 30g\n胡萝卜 30g\n宝宝面条 30g',
            steps: '1. 牛肉冷水下锅焯水，捞出切碎\n2. 胡萝卜擦丝再切碎\n3. 面条煮软后加入牛肉和胡萝卜再煮 3 分钟\n4. 捞出剪短到合适长度',
            tips: '牛肉要选里脊这类嫩部位。首次加牛肉只给一小勺，观察三天有没有过敏反应。',
            duration_min: 20,
            created_at: isoNow,
        },
    ],

    logs: [],
};

let nextId = 9100;
function newId() {
    nextId += 1;
    return nextId;
}

// ───────────────────────── 假记录 ─────────────────────────
// 围绕「今天」铺一批记录，让周视图和月历都有圆点可看。
const SEED_LOGS = [
    // 今天：四餐都有
    { day: 0, meal: '早餐', title: '强化铁米粉糊', amount: '约 30g', reaction: '很爱吃', note: '第一次加蛋黄，拌了 1/4 个' },
    { day: 0, meal: '午餐', title: '外婆的南瓜小米粥', amount: '小半碗', reaction: '很爱吃', note: '' },
    { day: 0, meal: '晚餐', title: '牛肉胡萝卜碎面', amount: '约 50g', reaction: '吃了一些', note: '牛肉剩了一点' },
    { day: 0, meal: '加餐', title: '蒸苹果泥', amount: '2 勺', reaction: '很爱吃', note: '' },
    // 昨天
    { day: -1, meal: '早餐', title: '强化铁米粉糊', amount: '约 30g', reaction: '很爱吃', note: '' },
    { day: -1, meal: '午餐', title: '西兰花土豆泥', amount: '小半碗', reaction: '吃了一些', note: '西兰花有点抗拒' },
    { day: -1, meal: '晚餐', title: '鳕鱼粥', amount: '约 60g', reaction: '很爱吃', note: '' },
    // 前天
    { day: -2, meal: '早餐', title: '蛋黄泥', amount: '1/2 个', reaction: '很爱吃', note: '' },
    { day: -2, meal: '午餐', title: '胡萝卜牛肉粥', amount: '小半碗', reaction: '很爱吃', note: '' },
    { day: -2, meal: '加餐', title: '香蕉泥', amount: '半根', reaction: '吃了一些', note: '' },
    // 更早几天，让月历有内容
    { day: -3, meal: '早餐', title: '强化铁米粉糊', amount: '约 30g', reaction: '很爱吃', note: '' },
    { day: -3, meal: '午餐', title: '南瓜泥', amount: '小半碗', reaction: '很爱吃', note: '' },
    { day: -4, meal: '午餐', title: '鸡肉青菜粥', amount: '小半碗', reaction: '吃了一些', note: '' },
    { day: -4, meal: '晚餐', title: '豆腐鱼泥', amount: '约 40g', reaction: '很爱吃', note: '' },
    { day: -5, meal: '早餐', title: '强化铁米粉糊', amount: '约 30g', reaction: '很爱吃', note: '' },
    { day: -5, meal: '午餐', title: '番茄鸡蛋碎面', amount: '小半碗', reaction: '很爱吃', note: '' },
    { day: -6, meal: '午餐', title: '西兰花土豆泥', amount: '小半碗', reaction: '很爱吃', note: '' },
    { day: -8, meal: '午餐', title: '南瓜小米粥', amount: '小半碗', reaction: '很爱吃', note: '' },
    { day: -9, meal: '早餐', title: '蛋黄泥', amount: '1/2 个', reaction: '很爱吃', note: '' },
    { day: -11, meal: '午餐', title: '牛肉胡萝卜碎面', amount: '约 50g', reaction: '吃了一些', note: '' },
    { day: -12, meal: '午餐', title: '鳕鱼粥', amount: '约 60g', reaction: '很爱吃', note: '' },
    { day: -14, meal: '午餐', title: '鸡肉青菜粥', amount: '小半碗', reaction: '很爱吃', note: '' },
];

(function seedLogs() {
    const today = dateUtil.today();
    SEED_LOGS.forEach((seed, index) => {
        state.logs.push({
            id: 8000 + index,
            family_id: FAMILY_ID,
            baby_id: BABY_ID,
            log_date: dateUtil.addDays(today, seed.day),
            meal_type: seed.meal,
            recipe_id: null,
            title: seed.title,
            amount: seed.amount,
            reaction: seed.reaction,
            note: seed.note,
            created_at: isoNow,
        });
    });
})();

// ───────────────────────── 数据层 ─────────────────────────
// 返回结构与 utils/store.js 完全一致：{ data, error }
function ok(data) {
    return Promise.resolve({ data, error: null });
}

function fail(message) {
    return Promise.resolve({ data: null, error: { message } });
}

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function byCreatedAt(a, b) {
    return String(a.created_at).localeCompare(String(b.created_at));
}

const store = {
    listFamilies() {
        return ok(clone(state.families));
    },

    createFamily(name) {
        const family = {
            id: newId(),
            owner_id: USER_ID,
            name,
            invite_code: 'DEMO' + String(newId()).slice(-4),
            created_at: isoNow,
        };
        state.families.push(family);
        state.members.push({ id: newId(), family_id: family.id, owner_id: USER_ID, owner_name: '英', created_at: isoNow });
        return ok(clone(family));
    },

    joinFamilyByCode(code) {
        const family = state.families.find(item => item.invite_code === String(code || '').trim().toUpperCase());
        if (!family) return fail('邀请码无效，请核对后重试');
        return ok(family.id);
    },

    listMembers(familyId) {
        return ok(clone(state.members.filter(item => item.family_id === familyId)));
    },

    listBabies(familyId) {
        return ok(clone(state.babies.filter(item => item.family_id === familyId)));
    },

    createBaby(payload) {
        const baby = {
            id: newId(),
            family_id: payload.family_id,
            name: payload.name,
            birthday: payload.birthday,
            gender: payload.gender || null,
            allergies: payload.allergies || null,
            note: payload.note || null,
            created_at: isoNow,
        };
        state.babies.push(baby);
        return ok(clone(baby));
    },

    updateBaby(id, patch) {
        const baby = state.babies.find(item => item.id === id);
        if (!baby) return fail('宝宝档案不存在');
        ['name', 'birthday', 'gender', 'allergies', 'note'].forEach(key => {
            if (patch[key] !== undefined) baby[key] = patch[key];
        });
        return ok(clone(baby));
    },

    removeBaby(id) {
        state.babies = state.babies.filter(item => item.id !== id);
        state.logs = state.logs.filter(item => item.baby_id !== id);
        return ok(null);
    },

    listRecipes(familyId) {
        const rows = state.recipes.filter(item => item.family_id === familyId).slice().sort((a, b) => byCreatedAt(b, a));
        return ok(clone(rows));
    },

    createRecipe(payload) {
        const recipe = {
            id: newId(),
            family_id: payload.family_id,
            title: payload.title,
            category: payload.category || null,
            min_month: payload.min_month === undefined ? null : payload.min_month,
            max_month: payload.max_month === undefined ? null : payload.max_month,
            ingredients: payload.ingredients || null,
            steps: payload.steps || null,
            tips: payload.tips || null,
            duration_min: payload.duration_min === undefined ? null : payload.duration_min,
            created_at: isoNow,
        };
        state.recipes.push(recipe);
        return ok(clone(recipe));
    },

    updateRecipe(id, patch) {
        const recipe = state.recipes.find(item => item.id === id);
        if (!recipe) return fail('这个食谱不存在或已被删除');
        ['title', 'category', 'min_month', 'max_month', 'ingredients', 'steps', 'tips', 'duration_min'].forEach(key => {
            if (patch[key] !== undefined) recipe[key] = patch[key];
        });
        return ok(clone(recipe));
    },

    removeRecipe(id) {
        state.recipes = state.recipes.filter(item => item.id !== id);
        state.logs.forEach(item => {
            if (item.recipe_id === id) item.recipe_id = null;
        });
        return ok(null);
    },

    listLogsInRange(familyId, fromDate, toDate) {
        const rows = state.logs
            .filter(item => item.family_id === familyId && item.log_date >= fromDate && item.log_date <= toDate)
            .slice()
            .sort(byCreatedAt);
        return ok(clone(rows));
    },

    getLog(id) {
        const log = state.logs.find(item => item.id === id);
        if (!log) return ok(null);
        return ok(clone(log));
    },

    createLog(payload) {
        const log = {
            id: newId(),
            family_id: payload.family_id,
            baby_id: payload.baby_id === undefined ? null : payload.baby_id,
            log_date: payload.log_date,
            meal_type: payload.meal_type,
            recipe_id: payload.recipe_id === undefined ? null : payload.recipe_id,
            title: payload.title,
            amount: payload.amount || null,
            reaction: payload.reaction || null,
            note: payload.note || null,
            created_at: isoNow,
        };
        state.logs.push(log);
        return ok(clone(log));
    },

    updateLog(id, patch) {
        const log = state.logs.find(item => item.id === id);
        if (!log) return fail('这条记录不存在或已被删除');
        ['log_date', 'meal_type', 'baby_id', 'recipe_id', 'title', 'amount', 'reaction', 'note'].forEach(key => {
            if (patch[key] !== undefined) log[key] = patch[key];
        });
        return ok(clone(log));
    },

    removeLog(id) {
        state.logs = state.logs.filter(item => item.id !== id);
        return ok(null);
    },
};

// 假会话：结构与 cloud.auth.getSession() 的 data 一致
function session() {
    return { user: clone(state.user) };
}

module.exports = { DEMO_MODE, store, session, state };
