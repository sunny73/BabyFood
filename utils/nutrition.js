// 营养分析：把每餐记录拆成「食材 → 类别」，再在区间上做覆盖度、多样性与偏食判断。
// 纯本地关键词匹配，不联网、不入库；识别不到就当没有，不做猜测。
//
// 用法：
//   const nutrition = require('../../utils/nutrition');
//   const report = nutrition.analyze({ logs, recipeMap, from, to, months, stage, today });
//
// 结论仅作日常参考，不构成医疗建议。

const meat = require('./meat');
const dateUtil = require('./date');

// ───────────────────────── 类别 ─────────────────────────
const GROUPS = [
    { key: 'grain', label: '谷薯类', desc: '米粉、粥、面条、软饭等主食' },
    { key: 'protein', label: '肉禽鱼蛋', desc: '红肉、禽肉、鱼虾、蛋、肝脏' },
    { key: 'veg', label: '蔬菜', desc: '南瓜、胡萝卜、绿叶菜、菌菇等' },
    { key: 'fruit', label: '水果', desc: '苹果、香蕉、牛油果等' },
    { key: 'soy', label: '豆制品', desc: '豆腐、豆浆、豆干等' },
    { key: 'dairy', label: '奶类', desc: '酸奶、奶酪、牛奶' },
];

const GROUP_LABEL = {};
GROUPS.forEach(item => {
    GROUP_LABEL[item.key] = item.label;
});

// 调味料与不能算食材的词，先从文本里剔除，避免误判。
// 注意：这里只做植物性/奶类识别，肉类由 meat.js 负责，所以不能放「牛油」（会误杀牛油果）。
const IGNORE_WORDS = [
    '鱼肝油', '蛋白粉', '淀粉', '核桃油', '亚麻籽油', '芝麻油', '橄榄油', '菜籽油',
    '食用油', '猪油', '黄油', '鸡精', '酱油', '食盐', '温水', '清水', '开水',
];

// 关键词 → 食材。长词优先匹配，命中后把词从文本里「吃掉」，避免「胡萝卜」再被算成「萝卜」。
const FOOD_WORDS = [
    // 谷薯类
    { word: '强化铁米粉', name: '米粉', group: 'grain', iron: true },
    { word: '高铁米粉', name: '米粉', group: 'grain', iron: true },
    { word: '米粉', name: '米粉', group: 'grain', iron: true },
    { word: '黄小米', name: '小米', group: 'grain' },
    { word: '小米', name: '小米', group: 'grain' },
    { word: '大米', name: '大米', group: 'grain' },
    { word: '米饭', name: '大米', group: 'grain' },
    { word: '软饭', name: '大米', group: 'grain' },
    { word: '白粥', name: '大米', group: 'grain' },
    { word: '稀饭', name: '大米', group: 'grain' },
    { word: '米粥', name: '大米', group: 'grain' },
    { word: '粥', name: '大米', group: 'grain' },
    { word: '拌饭', name: '大米', group: 'grain' },
    { word: '饭', name: '大米', group: 'grain' },
    { word: '宝宝面条', name: '面条', group: 'grain' },
    { word: '烂面条', name: '面条', group: 'grain' },
    { word: '面条', name: '面条', group: 'grain' },
    { word: '挂面', name: '面条', group: 'grain' },
    { word: '面片', name: '面条', group: 'grain' },
    { word: '烂面', name: '面条', group: 'grain' },
    { word: '碎面', name: '面条', group: 'grain' },
    { word: '小馄饨', name: '馄饨', group: 'grain' },
    { word: '馄饨', name: '馄饨', group: 'grain' },
    { word: '饺子', name: '饺子', group: 'grain' },
    { word: '馒头', name: '馒头', group: 'grain' },
    { word: '花卷', name: '花卷', group: 'grain' },
    { word: '面包', name: '面包', group: 'grain' },
    { word: '吐司', name: '面包', group: 'grain' },
    { word: '燕麦', name: '燕麦', group: 'grain' },
    { word: '麦片', name: '燕麦', group: 'grain' },
    { word: '藜麦', name: '藜麦', group: 'grain' },
    { word: '玉米粒', name: '玉米', group: 'grain' },
    { word: '玉米', name: '玉米', group: 'grain' },
    { word: '紫薯', name: '红薯', group: 'grain' },
    { word: '红薯', name: '红薯', group: 'grain' },
    { word: '地瓜', name: '红薯', group: 'grain' },
    { word: '土豆', name: '土豆', group: 'grain' },
    { word: '马铃薯', name: '土豆', group: 'grain' },
    { word: '山药', name: '山药', group: 'grain' },

    // 蔬菜
    { word: '贝贝南瓜', name: '南瓜', group: 'veg' },
    { word: '南瓜', name: '南瓜', group: 'veg' },
    { word: '胡萝卜', name: '胡萝卜', group: 'veg' },
    { word: '西兰花', name: '西兰花', group: 'veg' },
    { word: '青花菜', name: '西兰花', group: 'veg' },
    { word: '菠菜', name: '绿叶菜', group: 'veg', iron: true },
    { word: '小白菜', name: '绿叶菜', group: 'veg' },
    { word: '青菜', name: '绿叶菜', group: 'veg' },
    { word: '油菜', name: '绿叶菜', group: 'veg' },
    { word: '生菜', name: '绿叶菜', group: 'veg' },
    { word: '芹菜', name: '绿叶菜', group: 'veg' },
    { word: '韭菜', name: '绿叶菜', group: 'veg' },
    { word: '苋菜', name: '绿叶菜', group: 'veg' },
    { word: '空心菜', name: '绿叶菜', group: 'veg' },
    { word: '茼蒿', name: '绿叶菜', group: 'veg' },
    { word: '番茄', name: '番茄', group: 'veg' },
    { word: '西红柿', name: '番茄', group: 'veg' },
    { word: '黄瓜', name: '黄瓜', group: 'veg' },
    { word: '青瓜', name: '黄瓜', group: 'veg' },
    { word: '茄子', name: '茄子', group: 'veg' },
    { word: '冬瓜', name: '瓜类', group: 'veg' },
    { word: '丝瓜', name: '瓜类', group: 'veg' },
    { word: '苦瓜', name: '瓜类', group: 'veg' },
    { word: '四季豆', name: '豆角', group: 'veg' },
    { word: '荷兰豆', name: '豆角', group: 'veg' },
    { word: '豆角', name: '豆角', group: 'veg' },
    { word: '青豆', name: '青豆', group: 'veg' },
    { word: '豌豆', name: '青豆', group: 'veg' },
    { word: '香菇', name: '菌菇', group: 'veg' },
    { word: '金针菇', name: '菌菇', group: 'veg' },
    { word: '蘑菇', name: '菌菇', group: 'veg' },
    { word: '木耳', name: '菌菇', group: 'veg' },
    { word: '银耳', name: '菌菇', group: 'veg' },
    { word: '海带', name: '海藻', group: 'veg' },
    { word: '紫菜', name: '海藻', group: 'veg' },
    { word: '裙带菜', name: '海藻', group: 'veg' },
    { word: '莲藕', name: '莲藕', group: 'veg' },
    { word: '白萝卜', name: '白萝卜', group: 'veg' },
    { word: '萝卜', name: '白萝卜', group: 'veg' },
    { word: '洋葱', name: '洋葱', group: 'veg' },
    { word: '花菜', name: '花菜', group: 'veg' },
    { word: '包菜', name: '包菜', group: 'veg' },
    { word: '圆白菜', name: '包菜', group: 'veg' },
    { word: '时蔬', name: '蔬菜', group: 'veg' },
    { word: '蔬菜', name: '蔬菜', group: 'veg' },

    // 水果
    { word: '苹果', name: '苹果', group: 'fruit' },
    { word: '香蕉', name: '香蕉', group: 'fruit' },
    { word: '雪梨', name: '梨', group: 'fruit' },
    { word: '梨', name: '梨', group: 'fruit' },
    { word: '水蜜桃', name: '桃', group: 'fruit' },
    { word: '油桃', name: '桃', group: 'fruit' },
    { word: '蟠桃', name: '桃', group: 'fruit' },
    { word: '桃子', name: '桃', group: 'fruit' },
    { word: '草莓', name: '草莓', group: 'fruit' },
    { word: '蓝莓', name: '蓝莓', group: 'fruit' },
    { word: '葡萄', name: '葡萄', group: 'fruit' },
    { word: '橙子', name: '橙子', group: 'fruit' },
    { word: '橘子', name: '橘子', group: 'fruit' },
    { word: '柚子', name: '柚子', group: 'fruit' },
    { word: '西瓜', name: '西瓜', group: 'fruit' },
    { word: '芒果', name: '芒果', group: 'fruit' },
    { word: '猕猴桃', name: '猕猴桃', group: 'fruit' },
    { word: '火龙果', name: '火龙果', group: 'fruit' },
    { word: '牛油果', name: '牛油果', group: 'fruit' },
    { word: '樱桃', name: '樱桃', group: 'fruit' },
    { word: '菠萝', name: '菠萝', group: 'fruit' },
    { word: '哈密瓜', name: '哈密瓜', group: 'fruit' },

    // 豆制品
    { word: '内酯豆腐', name: '豆腐', group: 'soy' },
    { word: '嫩豆腐', name: '豆腐', group: 'soy' },
    { word: '豆腐', name: '豆腐', group: 'soy' },
    { word: '豆浆', name: '豆浆', group: 'soy' },
    { word: '豆腐干', name: '豆干', group: 'soy' },
    { word: '豆干', name: '豆干', group: 'soy' },
    { word: '千张', name: '豆皮', group: 'soy' },
    { word: '腐竹', name: '豆皮', group: 'soy' },
    { word: '豆皮', name: '豆皮', group: 'soy' },
    { word: '鹰嘴豆', name: '鹰嘴豆', group: 'soy' },
    { word: '黄豆', name: '黄豆', group: 'soy' },
    { word: '大豆', name: '黄豆', group: 'soy' },

    // 奶类
    { word: '无糖酸奶', name: '酸奶', group: 'dairy' },
    { word: '酸奶', name: '酸奶', group: 'dairy' },
    { word: '奶酪', name: '奶酪', group: 'dairy' },
    { word: '芝士', name: '奶酪', group: 'dairy' },
    { word: '牛奶', name: '牛奶', group: 'dairy' },
    { word: '配方奶', name: '配方奶', group: 'dairy' },
    { word: '母乳', name: '母乳', group: 'dairy' },
];

// 长词优先
const SORTED_WORDS = FOOD_WORDS.slice().sort((a, b) => b.word.length - a.word.length);

// 肉禽鱼蛋的富铁来源（红肉、肝脏、血制品、蛋黄）
const IRON_MEATS = ['牛肉', '羊肉', '猪肉', '内脏', '血制品', '蛋类'];

// ───────────────────────── 各阶段目标 ─────────────────────────
// required：这一阶段每天应该出现的类别；perWeek：一周至少几餐
const STAGE_TARGETS = {
    under6: { required: [], perWeek: {}, variety: 0, iron: 0 },
    m6: { required: ['grain', 'protein', 'veg'], perWeek: { grain: 7, protein: 5, veg: 5 }, variety: 6, iron: 4 },
    m7_8: { required: ['grain', 'protein', 'veg', 'fruit'], perWeek: { grain: 7, protein: 7, veg: 7, fruit: 5 }, variety: 10, iron: 4 },
    m9_11: { required: ['grain', 'protein', 'veg', 'fruit', 'soy'], perWeek: { grain: 7, protein: 7, veg: 7, fruit: 7, soy: 2 }, variety: 15, iron: 5 },
    m12_17: { required: ['grain', 'protein', 'veg', 'fruit', 'soy'], perWeek: { grain: 7, protein: 7, veg: 7, fruit: 7, soy: 3 }, variety: 25, iron: 5 },
    m18_plus: { required: ['grain', 'protein', 'veg', 'fruit', 'soy'], perWeek: { grain: 7, protein: 7, veg: 7, fruit: 7, soy: 3 }, variety: 25, iron: 5 },
};

const DEFAULT_TARGET = STAGE_TARGETS.m9_11;

function targetsOf(stageKey) {
    return STAGE_TARGETS[stageKey] || DEFAULT_TARGET;
}

// ───────────────────────── 识别 ─────────────────────────
function textOfLog(log, recipeMap) {
    const parts = [];
    if (log && log.title) parts.push(log.title);
    const recipe = log && log.recipe_id && recipeMap ? recipeMap[log.recipe_id] : null;
    if (recipe) {
        if (recipe.title) parts.push(recipe.title);
        if (recipe.ingredients) parts.push(recipe.ingredients);
    }
    return parts.join(' ');
}

// 从一段文本里识别食材 → [{ name, group, iron }]
function detectFoods(text) {
    let rest = String(text || '');
    if (rest === '') return [];
    IGNORE_WORDS.forEach(word => {
        rest = rest.split(word).join(' ');
    });
    const found = [];
    SORTED_WORDS.forEach(entry => {
        if (rest.indexOf(entry.word) < 0) return;
        rest = rest.split(entry.word).join(' ');
        if (!found.some(item => item.name === entry.name)) {
            found.push({ name: entry.name, group: entry.group, iron: !!entry.iron });
        }
    });
    return found;
}

// 单条记录吃了什么：菜名 + 关联食谱的食材 + 肉类识别
function foodsOfLog(log, recipeMap) {
    const text = textOfLog(log, recipeMap);
    const list = detectFoods(text);
    meat.detect(text).forEach(item => {
        if (!list.some(one => one.name === item.label)) {
            list.push({
                name: item.label,
                group: 'protein',
                iron: IRON_MEATS.indexOf(item.label) >= 0,
            });
        }
    });
    return list;
}

function dayCount(from, to) {
    const a = dateUtil.parseDate(from);
    const b = dateUtil.parseDate(to);
    if (!a || !b) return 0;
    return Math.round((b.getTime() - a.getTime()) / 86400000) + 1;
}

function weeksOf(days) {
    return days > 0 ? days / 7 : 1;
}

function pct(part, total) {
    if (!total) return 0;
    return Math.round((part / total) * 100);
}

// ───────────────────────── 主分析 ─────────────────────────
// options: { logs, recipeMap, from, to, months, stageKey, today }
function analyze(options) {
    const opt = options || {};
    const logs = opt.logs || [];
    const recipeMap = opt.recipeMap || null;
    const from = opt.from;
    const to = opt.to;
    const today = opt.today || dateUtil.today();
    const targets = targetsOf(opt.stageKey);

    // 区间只算到今天为止，未来日期不计入分母
    const effectiveTo = to > today ? today : to;
    const totalDays = from && effectiveTo && effectiveTo >= from ? dayCount(from, effectiveTo) : 0;
    const weeks = weeksOf(totalDays);

    const report = {
        from,
        to,
        effectiveTo,
        totalDays,
        recordedDays: 0,
        mealCount: logs.length,
        avgMeals: 0,
        foodCount: 0,
        groups: [],
        iron: { meals: 0, days: 0, target: 0, status: 'missing', sources: [] },
        variety: { perWeek: 0, target: targets.variety, status: 'missing', total: 0, top: [] },
        reactions: { loved: 0, some: 0, disliked: 0, allergy: 0, none: 0, dislikedItems: [], allergyItems: [] },
        dishRepeat: null,
        findings: [],
        suggestions: [],
        score: null,
        grade: '',
        gradeText: '',
        enough: false,
        disclaimer: '以上基于已记录的菜名与食材关键词自动分析，仅作日常参考，不构成医疗建议。过敏、早产或生长异常请遵医嘱。',
    };

    if (logs.length === 0) {
        report.findings.push({
            level: 'info',
            title: '这段时间还没有记录',
            detail: '记满 3 天以上，才能看出吃得是否全面。',
        });
        return report;
    }

    // ── 逐条识别 ──
    const byDate = {};
    const foodMeals = {};      // 食材 → 餐数
    const foodDays = {};       // 食材 → 天数
    const groupMeals = {};     // 类别 → 餐数
    const groupDays = {};      // 类别 → { 日期集合 }
    const ironSources = {};
    const ironDates = {};
    const dishCount = {};
    let ironMeals = 0;
    const allFoodNames = {};

    logs.forEach(log => {
        const date = log.log_date;
        byDate[date] = true;
        const foods = foodsOfLog(log, recipeMap);

        foods.forEach(food => {
            allFoodNames[food.name] = true;
            foodMeals[food.name] = (foodMeals[food.name] || 0) + 1;
            if (!foodDays[food.name]) foodDays[food.name] = {};
            foodDays[food.name][date] = true;

            groupMeals[food.group] = (groupMeals[food.group] || 0) + 1;
            if (!groupDays[food.group]) groupDays[food.group] = {};
            groupDays[food.group][date] = true;

            if (food.iron) {
                ironSources[food.name] = (ironSources[food.name] || 0) + 1;
                ironDates[date] = true;
            }
        });

        if (foods.some(food => food.iron)) ironMeals += 1;

        const dish = (log.title || '').trim();
        if (dish) dishCount[dish] = (dishCount[dish] || 0) + 1;

        const reaction = log.reaction || '';
        if (reaction === '很爱吃') report.reactions.loved += 1;
        else if (reaction === '吃了一些') report.reactions.some += 1;
        else if (reaction === '不爱吃') {
            report.reactions.disliked += 1;
            if (dish && report.reactions.dislikedItems.indexOf(dish) < 0) report.reactions.dislikedItems.push(dish);
        } else if (reaction === '过敏') {
            report.reactions.allergy += 1;
            if (dish && report.reactions.allergyItems.indexOf(dish) < 0) report.reactions.allergyItems.push(dish);
        } else {
            report.reactions.none += 1;
        }
    });

    const recordedDays = Object.keys(byDate).length;
    report.recordedDays = recordedDays;
    report.avgMeals = recordedDays > 0 ? Math.round((logs.length / recordedDays) * 10) / 10 : 0;
    report.foodCount = Object.keys(allFoodNames).length;

    // ── 类别覆盖 ──
    // 需求按「有记录的天数」折算：只记了 12 天，就不该要求满 22 天的量。
    const recordedWeeks = weeksOf(recordedDays);
    report.groups = GROUPS.map(group => {
        const meals = groupMeals[group.key] || 0;
        const days = groupDays[group.key] ? Object.keys(groupDays[group.key]).length : 0;
        const required = targets.required.indexOf(group.key) >= 0;
        const perWeekTarget = targets.perWeek[group.key] || 0;
        const perWeek = recordedWeeks > 0 ? Math.round((meals / recordedWeeks) * 10) / 10 : 0;
        let status = 'extra';
        let statusText = '有记录';
        let need = 0;
        if (required) {
            need = Math.max(1, Math.round((perWeekTarget / 7) * recordedDays));
            if (meals === 0) {
                status = 'missing';
                statusText = '完全没吃';
            } else if (meals < need) {
                status = 'low';
                statusText = '偏少';
            } else {
                status = 'good';
                statusText = '达标';
            }
        }
        return {
            key: group.key,
            label: group.label,
            desc: group.desc,
            required,
            meals,
            days,
            perWeek,
            target: perWeekTarget,
            need,
            status,
            statusText,
            coverPct: pct(days, recordedDays),
        };
    });

    // ── 富铁食材 ──
    const ironNeed = targets.iron > 0 ? Math.max(1, Math.round((targets.iron / 7) * recordedDays)) : 0;
    report.iron = {
        meals: ironMeals,
        days: Object.keys(ironDates).length,
        target: targets.iron,
        need: ironNeed,
        status: targets.iron === 0 ? 'extra' : (ironMeals === 0 ? 'missing' : (ironMeals < ironNeed ? 'low' : 'good')),
        sources: Object.keys(ironSources)
            .map(name => ({ name, count: ironSources[name] }))
            .sort((a, b) => b.count - a.count),
    };

    // ── 食材多样性：按自然周分桶，只和「那一周实际记了几天」比 ──
    const bucket = {};
    const bucketDays = {};
    logs.forEach(log => {
        const weekKey = dateUtil.startOfWeek(log.log_date);
        if (!bucket[weekKey]) bucket[weekKey] = {};
        if (!bucketDays[weekKey]) bucketDays[weekKey] = {};
        bucketDays[weekKey][log.log_date] = true;
        foodsOfLog(log, recipeMap).forEach(food => {
            bucket[weekKey][food.name] = true;
        });
    });
    const bucketKeys = Object.keys(bucket);
    const bucketCounts = bucketKeys.map(key => Object.keys(bucket[key]).length);
    const avgVariety = bucketCounts.length > 0
        ? Math.round((bucketCounts.reduce((sum, n) => sum + n, 0) / bucketCounts.length) * 10) / 10
        : 0;
    // 只记了 2 天的一周，不该要求满一周的种类数：目标按记录天数折算
    let ratioSum = 0;
    bucketKeys.forEach(key => {
        const daysInBucket = Object.keys(bucketDays[key]).length;
        const scaled = Math.max(2, targets.variety * Math.min(1, daysInBucket / 7));
        ratioSum += Object.keys(bucket[key]).length / scaled;
    });
    const varietyRatio = bucketKeys.length > 0 ? ratioSum / bucketKeys.length : 0;
    report.variety = {
        perWeek: avgVariety,
        target: targets.variety,
        ratio: Math.round(varietyRatio * 100) / 100,
        total: report.foodCount,
        status: targets.variety === 0 ? 'extra' : (varietyRatio >= 1 ? 'good' : (varietyRatio >= 0.6 ? 'low' : 'missing')),
        top: Object.keys(foodMeals)
            .map(name => ({ name, meals: foodMeals[name], days: Object.keys(foodDays[name] || {}).length }))
            .sort((a, b) => (b.meals - a.meals) || (a.name.localeCompare(b.name)))
            .slice(0, 12),
    };

    // ── 菜名重复度 ──
    const dishNames = Object.keys(dishCount);
    if (dishNames.length > 0) {
        const top = dishNames
            .map(name => ({ name, count: dishCount[name] }))
            .sort((a, b) => b.count - a.count)[0];
        report.dishRepeat = { name: top.name, count: top.count, share: pct(top.count, logs.length) };
    }

    // ── 结论 ──
    const findings = [];
    const suggestions = [];

    const missing = report.groups.filter(item => item.status === 'missing');
    const low = report.groups.filter(item => item.status === 'low');
    const good = report.groups.filter(item => item.status === 'good');

    if (good.length > 0) {
        findings.push({
            level: 'good',
            title: '这几类吃到了：' + good.map(item => item.label).join('、'),
            detail: '覆盖天数：' + good.map(item => item.label + ' ' + item.days + ' 天').join('，') + '。',
        });
    }
    if (missing.length > 0) {
        findings.push({
            level: 'bad',
            title: '这段时间完全没吃：' + missing.map(item => item.label).join('、'),
            detail: '按当前月龄，这几类建议每天或每周都要有。',
        });
        missing.forEach(item => {
            suggestions.push('补上' + item.label + '：' + suggestFor(item.key, opt.months));
        });
    }
    if (low.length > 0) {
        findings.push({
            level: 'warn',
            title: '吃得偏少：' + low.map(item => item.label).join('、'),
            detail: low.map(item => item.label + ' ' + item.meals + ' 餐（按已记录的 ' + recordedDays + ' 天，建议至少 ' + item.need + ' 餐）').join('；') + '。',
        });
        low.forEach(item => {
            suggestions.push(item.label + '再加一点：' + suggestFor(item.key, opt.months));
        });
    }

    if (report.iron.status === 'missing' || report.iron.status === 'low') {
        findings.push({
            level: report.iron.status === 'missing' ? 'bad' : 'warn',
            title: report.iron.status === 'missing' ? '没有富铁食材' : '富铁食材偏少',
            detail: '共 ' + report.iron.meals + ' 餐含富铁食材（按已记录的 ' + recordedDays + ' 天，建议至少 ' + ironNeed + ' 餐）。缺铁会影响血红蛋白合成。',
        });
        suggestions.push('补铁：红肉泥（牛肉、猪肉）、动物肝脏、蛋黄、强化铁米粉轮着来，肝脏每周 1～2 次就够。');
    } else if (report.iron.status === 'good') {
        findings.push({
            level: 'good',
            title: '富铁食材够用',
            detail: '共 ' + report.iron.meals + ' 餐含富铁食材，主要来自：' + report.iron.sources.slice(0, 4).map(item => item.name).join('、') + '。',
        });
    }

    if (report.variety.status !== 'extra') {
        if (report.variety.status === 'good') {
            findings.push({
                level: 'good',
                title: '食材种类够丰富',
                detail: '平均每周约 ' + report.variety.perWeek + ' 种（满周建议 ' + targets.variety + ' 种以上），区间内共 ' + report.variety.total + ' 种。',
            });
        } else {
            findings.push({
                level: 'warn',
                title: '食材种类偏少',
                detail: '平均每周约 ' + report.variety.perWeek + ' 种，满周建议 ' + targets.variety + ' 种以上。种类少容易缺某类营养素。',
            });
            suggestions.push('每周换着加 2～3 种新食材，同一类里轮换（比如蔬菜换成西兰花、菠菜、番茄）。');
        }
    }

    // 偏食信号：单一食材 / 单一菜名占比过高
    const topFood = report.variety.top[0];
    if (topFood && logs.length >= 6 && topFood.meals / logs.length >= 0.35) {
        findings.push({
            level: 'warn',
            title: '「' + topFood.name + '」吃得太集中',
            detail: topFood.name + ' 出现 ' + topFood.meals + ' 餐，占全部记录的 ' + pct(topFood.meals, logs.length) + '%。长期单一容易营养不均衡。',
        });
        suggestions.push('把「' + topFood.name + '」和同类其它食材轮换，比如同类里换 2～3 种交替吃。');
    }
    if (report.dishRepeat && logs.length >= 6 && report.dishRepeat.count >= 3 && report.dishRepeat.share >= 30) {
        findings.push({
            level: 'warn',
            title: '「' + report.dishRepeat.name + '」重复较多',
            detail: '这道菜出现 ' + report.dishRepeat.count + ' 次，占 ' + report.dishRepeat.share + '%。',
        });
    }

    // 进食反应
    const rated = report.reactions.loved + report.reactions.some + report.reactions.disliked + report.reactions.allergy;
    if (report.reactions.allergy > 0) {
        findings.push({
            level: 'bad',
            title: '记录到过敏反应',
            detail: '涉及：' + report.reactions.allergyItems.join('、') + '。先停掉可疑食材，必要时就医。',
        });
        suggestions.push('出现过敏反应先停掉可疑食材，3 天内只吃已确认安全的食物；反复出现或症状明显请就医。');
    }
    if (rated > 0 && report.reactions.disliked / rated >= 0.25) {
        findings.push({
            level: 'warn',
            title: '不爱吃的比例偏高',
            detail: '记了反应的 ' + rated + ' 餐里有 ' + report.reactions.disliked + ' 餐不爱吃'
                + (report.reactions.dislikedItems.length ? '（' + report.reactions.dislikedItems.slice(0, 4).join('、') + '）' : '') + '。',
        });
        suggestions.push('不爱吃的食材别硬喂，隔几天换个做法再试，反复呈现 8～15 次很多宝宝才会接受。');
    } else if (rated > 0 && report.reactions.loved / rated >= 0.6) {
        findings.push({
            level: 'good',
            title: '接受度不错',
            detail: '记了反应的 ' + rated + ' 餐里 ' + report.reactions.loved + ' 餐很爱吃。',
        });
    }

    // 记录完整度
    if (totalDays > 0 && recordedDays < totalDays) {
        const cover = pct(recordedDays, totalDays);
        if (cover < 60) {
            findings.push({
                level: 'info',
                title: '记录不够完整',
                detail: '这 ' + totalDays + ' 天里只记了 ' + recordedDays + ' 天（' + cover + '%），结论仅供参考。',
            });
        }
    }

    // ── 评分 ──
    let score = null;
    if (targets.required.length > 0) {
        const requiredGroups = report.groups.filter(item => item.required);
        const groupScore = requiredGroups.reduce((sum, item) => {
            if (item.status === 'good') return sum + 1;
            if (item.status === 'low') return sum + 0.5;
            return sum;
        }, 0) / requiredGroups.length;

        const ironScore = ironNeed > 0 ? Math.min(1, ironMeals / ironNeed) : 1;
        const varietyScore = targets.variety > 0 ? Math.min(1, varietyRatio) : 1;
        const acceptScore = rated > 0
            ? Math.max(0, 1 - (report.reactions.disliked + report.reactions.allergy * 2) / rated)
            : 0.7;

        score = Math.round(
            groupScore * 50 + ironScore * 20 + varietyScore * 20 + acceptScore * 10
        );
        if (report.reactions.allergy > 0) score = Math.max(0, score - 10);
        if (recordedDays < 3) score = null; // 记录太少不给分
    }

    report.findings = findings;
    report.suggestions = dedupe(suggestions);
    report.score = score;
    report.grade = score === null ? '' : (score >= 85 ? 'A' : (score >= 70 ? 'B' : (score >= 55 ? 'C' : 'D')));
    report.gradeText = score === null
        ? '记录太少，暂不打分'
        : (score >= 85 ? '营养比较均衡' : (score >= 70 ? '整体不错，有小缺口' : (score >= 55 ? '有明显缺口，建议调整' : '需要重点调整')));
    report.enough = recordedDays >= 3;

    return report;
}

function suggestFor(groupKey, months) {
    const young = typeof months === 'number' && months < 9;
    switch (groupKey) {
        case 'grain':
            return young ? '强化铁米粉、软烂白粥' : '软饭、烂面条、小馄饨、杂粮粥';
        case 'protein':
            return young ? '牛肉泥、猪肉泥、鸡肉泥、蛋黄' : '肉末、鱼虾、蒸蛋羹、肉丸';
        case 'veg':
            return young ? '南瓜泥、胡萝卜泥、西兰花泥' : '绿叶菜、番茄、菌菇，切碎拌进饭里';
        case 'fruit':
            return young ? '苹果泥、香蕉泥、牛油果泥' : '香蕉段、蓝莓、蒸苹果，切小块当加餐';
        case 'soy':
            return young ? '嫩豆腐泥、豆浆（少量）' : '豆腐、豆干、豆浆，和肉蛋搭配';
        case 'dairy':
            return '无糖酸奶、奶酪（1 岁后再加牛奶）';
        default:
            return '';
    }
}

function dedupe(list) {
    const seen = {};
    const out = [];
    list.forEach(item => {
        if (item && !seen[item]) {
            seen[item] = true;
            out.push(item);
        }
    });
    return out;
}

module.exports = {
    GROUPS,
    GROUP_LABEL,
    STAGE_TARGETS,
    detectFoods,
    foodsOfLog,
    analyze,
};
