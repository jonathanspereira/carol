'use client'; import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'; import { api, setAccessToken } from '@/lib/api';
export interface AuthUser{userId:string;companyId:string;email:string;name:string;roles:string[];permissions:string[];}
interface AuthCtx{user:AuthUser|null;loading:boolean;login:(e:string,p:string)=>Promise<void>;registerCompany:(d:Record<string,unknown>)=>Promise<void>;logout:()=>Promise<void>;hasPermission:(p:string)=>boolean;hasRole:(r:string)=>boolean;}
const Ctx=createContext<AuthCtx|null>(null); export function useAuth():AuthCtx{const c=useContext(Ctx);if(!c)throw new Error('useAuth must be inside AuthProvider');return c;}
export function AuthProvider({children}:{children:React.ReactNode}){const[user,setUser]=useState<AuthUser|null>(null);const[loading,setLoading]=useState(true);
useEffect(()=>{api.post<{accessToken:string;user:AuthUser}>('/auth/refresh',{}).then((d)=>{setAccessToken(d.accessToken);setUser(d.user);}).catch(()=>{setAccessToken(null);setUser(null);}).finally(()=>setLoading(false));},[]);
const login=useCallback(async(email:string,password:string)=>{const d=await api.post<{accessToken:string;user:AuthUser}>('/auth/login',{email,password});setAccessToken(d.accessToken);setUser(d.user);},[]);
const registerCompany=useCallback(async(d:Record<string,unknown>)=>{const r=await api.post<{accessToken:string;user:AuthUser}>('/auth/register-company',d);setAccessToken(r.accessToken);setUser(r.user);},[]);
const logout=useCallback(async()=>{try{await api.post('/auth/logout',{});}catch{/*ignore*/}setAccessToken(null);setUser(null);},[]);
const value=useMemo<AuthCtx>(()=>({user,loading,login,registerCompany,logout,hasPermission:(p)=>!!user?.permissions.includes(p)||!!user?.roles.includes('OWNER'),hasRole:(r)=>!!user?.roles.includes(r)}),[user,loading,login,registerCompany,logout]);
return <Ctx.Provider value={value}>{children}</Ctx.Provider>;}
