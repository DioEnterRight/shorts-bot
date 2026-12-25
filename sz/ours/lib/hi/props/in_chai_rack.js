// props/in_chai_rack.js: cast/in_props.js 'chai_rack' alone, for the model tools (opencheck, walkcheck, model_probe) and the library. See props/in_bench.js.
import * as B from './in_bench.js';
export const build = ctx => B.build(ctx, 'chai_rack'), demo = ctx => B.demo(ctx, 'chai_rack');
