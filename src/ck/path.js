// Where the ground's files lie, with a mark of their content so that an old copy is never used.
export const at = f => import.meta.env.BASE_URL + 'ck/' + f + '?' + __CK__;
