// props/in_kettle.js: cast/in_props.js 'kettle' alone, for the model tools (opencheck, walkcheck, model_probe) and the library. See props/in_bench.js.
import * as B from './in_bench.js';
export const build = ctx => B.build(ctx, 'kettle'), demo = ctx => B.demo(ctx, 'kettle');
