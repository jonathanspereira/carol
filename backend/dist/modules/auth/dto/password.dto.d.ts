export declare class ForgotPasswordDto {
    email: string;
}
export declare class ResetPasswordDto {
    token: string;
    password: string;
    passwordConfirmation: string;
}
export declare class ChangePasswordDto {
    currentPassword: string;
    newPassword: string;
}
