/**
 * Form validation utilities with detailed error messages
 */

export interface ValidationError {
  field: string;
  message: string;
}

export interface ValidatorRules {
  [field: string]: string[];
}

/**
 * Phone number validation (Malawi format)
 */
export function validatePhoneNumber(phone: string): boolean {
  // Support Malawi formats: +265XXX, 0XXXXXXXXX, etc
  const mwPhone = /^(\+265|0)?[1-9]\d{8}$/;
  return mwPhone.test(phone.replace(/\s/g, ""));
}

/**
 * Email validation
 */
export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Amount validation
 */
export function validateAmount(amount: string | number): boolean {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  return !isNaN(num) && num > 0;
}

/**
 * Required field validation
 */
export function validateRequired(value: any): boolean {
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return value !== null && value !== undefined;
}

/**
 * Minimum length validation
 */
export function validateMinLength(value: string, min: number): boolean {
  return value.length >= min;
}

/**
 * Maximum length validation
 */
export function validateMaxLength(value: string, max: number): boolean {
  return value.length <= max;
}

/**
 * Validate entire form with rules
 */
export function validateForm(
  data: Record<string, any>,
  rules: Record<string, string[]>,
): ValidationError[] {
  const errors: ValidationError[] = [];

  Object.entries(rules).forEach(([field, fieldRules]) => {
    const value = data[field];

    fieldRules.forEach((rule) => {
      const [ruleName, ...args] = rule.split(":");

      let isValid = true;
      let message = "";

      switch (ruleName) {
        case "required":
          isValid = validateRequired(value);
          message = `${field} is required`;
          break;

        case "email":
          isValid = validateEmail(value || "");
          message = `${field} must be a valid email`;
          break;

        case "phone":
          isValid = validatePhoneNumber(value || "");
          message = `${field} must be a valid phone number`;
          break;

        case "amount":
          isValid = validateAmount(value);
          message = `${field} must be a valid positive number`;
          break;

        case "minLength":
          isValid = validateMinLength(value || "", parseInt(args[0]));
          message = `${field} must be at least ${args[0]} characters`;
          break;

        case "maxLength":
          isValid = validateMaxLength(value || "", parseInt(args[0]));
          message = `${field} must not exceed ${args[0]} characters`;
          break;

        case "min":
          isValid = parseFloat(value) >= parseFloat(args[0]);
          message = `${field} must be at least ${args[0]}`;
          break;

        case "max":
          isValid = parseFloat(value) <= parseFloat(args[0]);
          message = `${field} cannot exceed ${args[0]}`;
          break;

        case "match":
          isValid = value === data[args[0]];
          message = `${field} must match ${args[0]}`;
          break;
      }

      if (!isValid && message) {
        errors.push({ field, message });
      }
    });
  });

  return errors;
}

/**
 * Get first error for a field
 */
export function getFieldError(
  errors: ValidationError[],
  field: string,
): string | undefined {
  return errors.find((e) => e.field === field)?.message;
}

/**
 * Check if form has errors
 */
export function hasErrors(errors: ValidationError[]): boolean {
  return errors.length > 0;
}
