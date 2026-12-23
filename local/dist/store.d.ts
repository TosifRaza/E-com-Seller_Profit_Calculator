import type { PoolClient } from 'pg';
export declare function save(client: PoolClient, ctx: {
    workspace: string;
    subject: string;
    product: string;
    key: string;
}, raw: unknown): Promise<any>;
export declare function writeEstimate(client: PoolClient, ctx: {
    workspace: string;
    subject: string;
    product: string;
    key: string;
}, raw: unknown): Promise<any>;
