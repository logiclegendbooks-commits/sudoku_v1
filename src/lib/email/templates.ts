export function buildVerificationCodeEmail(code: string) {
  const subject = "Your Billionaire by Sudoku verification code";
  const text = [
    "Billionaire by Sudoku (winbysudoku.com)",
    "",
    `Your 6-digit verification code is: ${code}`,
    "",
    "This code expires in 10 minutes.",
    "If you did not create an account, you can ignore this email.",
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #FCF9F3; color: #081940; border: 1px solid #D5D1C8; border-radius: 12px;">
      <p style="margin: 0 0 12px; font-weight: bold; color: #14244B; font-size: 18px;">Billionaire by Sudoku</p>
      <h1 style="margin: 0 0 12px; font-size: 22px; color: #14244B;">Verify your email</h1>
      <p style="margin: 0 0 20px; font-size: 15px; color: #37456E;">Enter this 6-digit code to verify your account. It expires in 10 minutes.</p>
      <div style="background: #FFFFFF; border: 2px solid #F6BE39; border-radius: 8px; padding: 16px; text-align: center; font-family: monospace; font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #14244B;">
        ${code}
      </div>
      <p style="margin: 20px 0 0; font-size: 13px; color: #5F5E5A;">If you did not request this code, you can safely ignore this email.</p>
    </div>
  `;

  return { subject, text, html };
}

export function buildPasswordResetEmail(resetUrl: string) {
  const subject = "Reset your Billionaire by Sudoku password";
  const text = [
    "Billionaire by Sudoku (winbysudoku.com)",
    "",
    "Use the link below to set a new password (valid for 1 hour):",
    resetUrl,
    "",
    "If you did not request a password reset, you can ignore this email.",
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #FCF9F3; color: #081940; border: 1px solid #D5D1C8; border-radius: 12px;">
      <p style="margin: 0 0 12px; font-weight: bold; color: #14244B; font-size: 18px;">Billionaire by Sudoku</p>
      <h1 style="margin: 0 0 12px; font-size: 22px; color: #14244B;">Reset your password</h1>
      <p style="margin: 0 0 20px; font-size: 15px; color: #37456E;">Click the button below to choose a new password. This link works for 1 hour.</p>
      <p style="margin: 0 0 20px;">
        <a href="${resetUrl}" style="display: inline-block; background: #14244B; color: #FFFFFF; text-decoration: none; font-weight: bold; padding: 12px 24px; border-radius: 8px;">Set a new password</a>
      </p>
      <p style="margin: 0; font-size: 13px; color: #5F5E5A;">If you did not request a password reset, you can ignore this email.</p>
    </div>
  `;

  return { subject, text, html };
}
