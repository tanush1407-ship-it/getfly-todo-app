export const validEmail = (value) => typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) && value.length <= 254
export const validPassword = (value) => typeof value === 'string' && value.length >= 8 && value.length <= 128
export const validName = (value) => typeof value === 'string' && value.trim().length >= 2 && value.trim().length <= 80
export const validDate = (value) => value == null || value === '' || (typeof value === 'string' && !Number.isNaN(Date.parse(value)))
