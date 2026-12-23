// 肉类识别：判断一餐吃了什么肉（畜肉 / 禽肉 / 鱼虾 / 蛋 / 内脏 / 血制品）。
// 纯本地关键词匹配，不联网、不入库；识别不到就不显示，不做猜测。
//
// 用法：
//   const meat = require('../../utils/meat');
//   meat.meatsOfLog(log, recipeMap)   // 单条记录 → [{ label, short }]
//   meat.unionMeats(logs)             // 多条记录去重合并
//   meat.summarize(logs)              // 区间统计 → [{ label, short, count }]

// 先剔除容易误判的词：牛油果/牛奶里的「牛」不算牛肉，鱼肝油里的「肝」不算内脏。
const IGNORE_WORDS = [
    '牛油果', '牛奶', '酸奶', '奶酪', '黄油', '牛油', '猪油', '鸡精',
    '鱼肝油', '鱼油', '蛋白粉', '羊肚菌', '牛蒡',
];

// 规则按优先级排列，命中后把关键词从文本里「吃掉」，避免「鸡蛋」再被算成鸡肉、
// 「猪肝」再被算成猪肉。
const RULES = [
    { label: '内脏', short: '肝', keywords: ['猪肝', '鸡肝', '鸭肝', '鹅肝', '羊肝', '牛肝', '肝泥', '肝粉', '肝'] },
    { label: '血制品', short: '血', keywords: ['猪血', '鸭血', '鸡血', '血豆腐'] },
    { label: '蛋类', short: '蛋', keywords: ['鸡蛋', '鸭蛋', '鹌鹑蛋', '鹅蛋', '蛋黄', '蛋白', '蛋羹', '蒸蛋', '蛋花', '蛋清', '蛋'] },
    { label: '虾', short: '虾', keywords: ['虾仁', '虾泥', '基围虾', '虾皮', '虾'] },
    { label: '蟹', short: '蟹', keywords: ['蟹肉', '蟹黄', '蟹'] },
    { label: '鱼', short: '鱼', keywords: ['三文鱼', '鳕鱼', '鲈鱼', '黄鱼', '带鱼', '金枪鱼', '龙利鱼', '鳗鱼', '鲫鱼', '鲤鱼', '鲅鱼', '鳕', '鱼泥', '鱼粥', '鱼汤', '鱼丸', '鱼'] },
    { label: '牛肉', short: '牛', keywords: ['牛肉', '牛里脊', '牛排', '牛腱', '牛霖', '牛尾', '牛骨汤'] },
    { label: '羊肉', short: '羊', keywords: ['羊肉', '羊排', '羊里脊', '羊腿'] },
    { label: '猪肉', short: '猪', keywords: ['猪肉', '猪里脊', '猪排', '排骨', '猪蹄', '猪骨'] },
    { label: '鸡肉', short: '鸡', keywords: ['鸡肉', '鸡胸', '鸡腿', '鸡翅', '鸡汤', '鸡泥', '鸡茸', '鸡柳'] },
    { label: '鸭肉', short: '鸭', keywords: ['鸭肉', '鸭胸', '鸭腿', '鸭汤'] },
    { label: '鹅肉', short: '鹅', keywords: ['鹅肉', '鹅胸'] },
    { label: '兔肉', short: '兔', keywords: ['兔肉'] },
];

// 兜底：只写了「肉末 / 肉泥 / 肉丸」没写是什么肉时，标成「其它肉」，不硬猜。
const FALLBACK = { label: '其它肉', short: '肉', keywords: ['肉末', '肉泥', '肉丸', '肉糜', '肉松', '肉汤', '肉'] };

const ORDER = RULES.map(rule => rule.label).concat([FALLBACK.label]);

function ruleOf(label) {
    for (let i = 0; i < RULES.length; i += 1) {
        if (RULES[i].label === label) return RULES[i];
    }
    return FALLBACK;
}

// 从一段文本里识别肉类，返回 [{ label, short }]，按规则优先级排序。
function detect(text) {
    let rest = String(text || '');
    if (rest === '') return [];
    IGNORE_WORDS.forEach(word => {
        rest = rest.split(word).join(' ');
    });
    const found = [];
    RULES.forEach(rule => {
        let hit = false;
        rule.keywords.forEach(word => {
            if (rest.indexOf(word) >= 0) {
                hit = true;
                rest = rest.split(word).join(' ');
            }
        });
        if (hit && !found.some(item => item.label === rule.label)) {
            found.push({ label: rule.label, short: rule.short });
        }
    });
    if (found.length === 0 && FALLBACK.keywords.some(word => rest.indexOf(word) >= 0)) {
        found.push({ label: FALLBACK.label, short: FALLBACK.short });
    }
    return found;
}

// 把食谱列表转成 id → 食谱 的映射，方便按 recipe_id 查食材。
function buildRecipeMap(rows) {
    const map = {};
    (rows || []).forEach(item => {
        if (item && item.id !== undefined && item.id !== null) map[item.id] = item;
    });
    return map;
}

// 单条记录吃了什么肉：看菜名，关联了自建食谱的再看食谱名与食材。
function meatsOfLog(log, recipeMap) {
    if (!log) return [];
    const parts = [];
    if (log.title) parts.push(log.title);
    const recipe = log.recipe_id && recipeMap ? recipeMap[log.recipe_id] : null;
    if (recipe) {
        if (recipe.title) parts.push(recipe.title);
        if (recipe.ingredients) parts.push(recipe.ingredients);
    }
    return detect(parts.join(' '));
}

// 多条记录去重合并（保持规则顺序）。logs 可以是已 decorate 过、带 meats 字段的。
function unionMeats(logs) {
    const seen = {};
    const out = [];
    (logs || []).forEach(log => {
        const list = log && log.meats ? log.meats : meatsOfLog(log);
        list.forEach(item => {
            if (!seen[item.label]) {
                seen[item.label] = true;
                out.push(item);
            }
        });
    });
    return out;
}

// 区间统计：每种肉出现几餐，按次数从多到少。
function summarize(logs) {
    const counts = {};
    (logs || []).forEach(log => {
        const list = log && log.meats ? log.meats : meatsOfLog(log);
        list.forEach(item => {
            counts[item.label] = (counts[item.label] || 0) + 1;
        });
    });
    return Object.keys(counts)
        .map(label => ({
            label,
            short: ruleOf(label).short,
            count: counts[label],
        }))
        .sort((a, b) => (b.count - a.count) || (ORDER.indexOf(a.label) - ORDER.indexOf(b.label)));
}

module.exports = { detect, buildRecipeMap, meatsOfLog, unionMeats, summarize };
