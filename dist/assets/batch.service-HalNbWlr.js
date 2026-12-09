import{c as s,a as t}from"./index-DoIAedxU.js";/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const n=s("EllipsisVertical",[["circle",{cx:"12",cy:"12",r:"1",key:"41hilf"}],["circle",{cx:"12",cy:"5",r:"1",key:"gxeob9"}],["circle",{cx:"12",cy:"19",r:"1",key:"lyex9k"}]]);/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const o=s("Trash2",[["path",{d:"M3 6h18",key:"d0wm0j"}],["path",{d:"M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6",key:"4alrt4"}],["path",{d:"M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2",key:"v07s0e"}],["line",{x1:"10",x2:"10",y1:"11",y2:"17",key:"1uufr5"}],["line",{x1:"14",x2:"14",y1:"11",y2:"17",key:"xtxkd"}]]),p={async getBatches(e){return(await t.get("/batches",{params:e})).data},async getBatchById(e){return(await t.get(`/batches/${e}`)).data.data},async createBatch(e){return(await t.post("/batches",e)).data},async updateBatch(e,a){return(await t.put(`/batches/${e}`,a)).data},async updateStatus(e,a){return(await t.patch(`/batches/${e}/status`,{status:a})).data},async deleteBatch(e){return(await t.delete(`/batches/${e}`)).data}};export{n as E,o as T,p as b};
