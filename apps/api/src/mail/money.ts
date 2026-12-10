export const formatMoney = (minorUnits: number, currency = 'USD', locale = 'en-US') =>
    new Intl.NumberFormat(locale, { style: 'currency', currency }).format(minorUnits / 100);