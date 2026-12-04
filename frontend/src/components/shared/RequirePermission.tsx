'use client'; import { useAuth } from '@/features/auth/AuthProvider';
export function RequirePermission({permission,children,fallback=null}:{permission:string;children:React.ReactNode;fallback?:React.ReactNode}){const{hasPermission}=useAuth();return hasPermission(permission)?<>{children}</>:<>{fallback}</>;}
