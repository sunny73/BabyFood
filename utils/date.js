// 日期与月龄工具：全部用本地时区的 YYYY-MM-DD 字符串，避免 UTC 偏移导致跨天。

function pad(n) {
    return n < 10 ? '0' + n : '' + n;
}

function formatDate(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}

function today() {
    return formatDate(new Date());
}

function parseDate(text) {
    if (!text || typeof text !== 'string') return null;
    const parts = text.split('-');
    if (parts.length !== 3) return null;
    const y = Number(parts[0]);
    const m = Number(parts[1]);
    const d = Number(parts[2]);
    if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null;
    const date = new Date(y, m - 1, d);
    if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
    return date;
}

function addDays(text, days) {
    const date = parseDate(text);
    if (!date) return text;
    date.setDate(date.getDate() + days);
    return formatDate(date);
}

// 周一为一周起点
function startOfWeek(text) {
    const date = parseDate(text);
    if (!date) return text;
    const weekday = date.getDay();
    const diff = weekday === 0 ? -6 : 1 - weekday;
    date.setDate(date.getDate() + diff);
    return formatDate(date);
}

function startOfMonth(text) {
    const date = parseDate(text);
    if (!date) return text;
    return formatDate(new Date(date.getFullYear(), date.getMonth(), 1));
}

function endOfMonth(text) {
    const date = parseDate(text);
    if (!date) return text;
    return formatDate(new Date(date.getFullYear(), date.getMonth() + 1, 0));
}

const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

function weekdayLabel(text) {
    const date = parseDate(text);
    return date ? WEEKDAY_LABELS[date.getDay()] : '';
}

function isWeekend(text) {
    const date = parseDate(text);
    if (!date) return false;
    const day = date.getDay();
    return day === 0 || day === 6;
}

function monthDay(text) {
    const date = parseDate(text);
    if (!date) return text;
    return (date.getMonth() + 1) + '月' + date.getDate() + '日';
}

// 月龄：满月算 1 个月，出生当天算 0 个月。返回 { months, days, totalDays }。
function ageOf(birthday, at) {
    const birth = parseDate(birthday);
    const target = parseDate(at || today());
    if (!birth || !target) return null;
    const totalDays = Math.round((target.getTime() - birth.getTime()) / 86400000);
    if (totalDays < 0) return null;
    let months = (target.getFullYear() - birth.getFullYear()) * 12 + (target.getMonth() - birth.getMonth());
    let days = target.getDate() - birth.getDate();
    if (days < 0) {
        months -= 1;
        const prevMonthLast = new Date(target.getFullYear(), target.getMonth(), 0).getDate();
        days += prevMonthLast;
    }
    return { months, days, totalDays };
}

function ageText(birthday, at) {
    const age = ageOf(birthday, at);
    if (!age) return '';
    if (age.months <= 0) return age.days + ' 天';
    if (age.days === 0) return age.months + ' 个月';
    return age.months + ' 个月 ' + age.days + ' 天';
}

// 出生日期不能晚于今天，也不能早于 6 岁（辅食记录的实际使用区间）
function validBirthday(text) {
    const date = parseDate(text);
    if (!date) return false;
    const now = new Date();
    if (date.getTime() > now.getTime()) return false;
    const sixYearsAgo = new Date(now.getFullYear() - 6, now.getMonth(), now.getDate());
    return date.getTime() >= sixYearsAgo.getTime();
}

module.exports = {
    formatDate,
    today,
    parseDate,
    addDays,
    startOfWeek,
    startOfMonth,
    endOfMonth,
    weekdayLabel,
    isWeekend,
    monthDay,
    ageOf,
    ageText,
    validBirthday,
    WEEKDAY_LABELS,
};
