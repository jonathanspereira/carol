import { z } from 'zod';

export const loginSchema = z.object({ email: z.string().email('E-mail inválido'), password: z.string().min(1, 'Informe a senha') });
export type LoginValues = z.infer<typeof loginSchema>;

export const registerCompanySchema = z.object({
  businessName: z.string().min(1, 'Informe o nome da empresa'),
  cnpj: z.string().min(14, 'CNPJ inválido'),
  email: z.string().email('E-mail inválido'),
  ownerName: z.string().min(1, 'Informe o nome do responsável'),
  password: z.string().min(8, 'Senha deve ter ao menos 8 caracteres'),
  passwordConfirmation: z.string().min(1)
}).refine((d) => d.password === d.passwordConfirmation, { message: 'As senhas não coincidem', path: ['passwordConfirmation'] });
export type RegisterCompanyValues = z.infer<typeof registerCompanySchema>;

export const forgotPasswordSchema = z.object({ email: z.string().email('E-mail inválido') });
