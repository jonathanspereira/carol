# CAROL — API
`/api/v1`. Swagger `/api/v1/docs`. `{success,data,timestamp}` + `{statusCode,message,error,path,timestamp}`. httpOnly `carol_access` + `carol_refresh`; **no refresh token in JSON**; **`X-CSRF-Token`.** `Authorization: Bearer`. `X-Idempotency-Key`. 
Auth `register-company` `login` `refresh` `logout` `forgot-password` `reset-password` `me`. 
Resources `/companies /users /roles /permissions /customers /products /categories /ingredients /recipes /pricing /combos /orders /payments /cash-register /inventory /financial /reports /deliveries /settings /audit`. 
**Orders** `POST`, `GET`, `PATCH :id`, `PATCH :id/status`, `POST :id/cancel`, `POST :id/duplicate`, kanban fields. `orderNumber` 5-alnum. 
**Payments** `POST`, `GET`, `PATCH :id`, `POST :id/confirm-pix`, `POST refund`. **Cash** `GET current/summary`, `POST open`, `POST :id/movement`, `POST :id/close` `receiptsByMethod`. 
**Guards** `JwtAuthGuard`, `PermissionsGuard`, `RolesGuard`, `CsrfGuard`, `ThrottlerGuard`. Pagination `page,pageSize,search,sort`. 
**Requires external**: real PIX terminal, email provider, payment terminal NOT implemented; PIX `confirmed`. See `docs/DEPLOYMENT.md`.
