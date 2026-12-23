import type { PoolClient } from 'pg';
export declare class Fault extends Error {
    status: number;
    constructor(status: number, message: string);
}
type Context = {
    workspace: string;
    subject: string;
    role: string;
};
export declare function route(c: PoolClient, ctx: Context, method: string, url: URL, body: unknown): Promise<any>;
export {};
