/** 1234567 -> '1,234,567'. Written by hand so the receipt bytes never depend on the system language. */
export const amount = (rupees: number): string => String(rupees).replace(/\B(?=(\d{3})+$)/g, ',')
export const rupees = (value: number): string => `Rs ${amount(value)}`
