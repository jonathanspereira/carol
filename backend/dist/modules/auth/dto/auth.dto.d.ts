export declare class RegisterCompanyDto {
    businessName: string;
    cnpj: string;
    email: string;
    password: string;
    passwordConfirmation: string;
    ownerName: string;
}
export declare class LoginDto {
    email: string;
    password: string;
}
export declare class ForgotPasswordDto {
    email: string;
}
export declare class ResetPasswordDto {
    token: string;
    password: string;
    passwordConfirmation: string;
}
