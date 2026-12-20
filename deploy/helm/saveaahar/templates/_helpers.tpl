{{- define "saveaahar.labels" -}}
app.kubernetes.io/name: saveaahar
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/part-of: saveaahar
app.kubernetes.io/managed-by: {{ .Release.Service }}
app.kubernetes.io/version: {{ .Values.image.tag | quote }}
helm.sh/chart: {{ .Chart.Name }}-{{ .Chart.Version }}
{{- end -}}

{{/* Selector labels. Call with (dict "root" $ "component" "api"). */}}
{{- define "saveaahar.selector" -}}
app.kubernetes.io/name: saveaahar
app.kubernetes.io/instance: {{ .root.Release.Name }}
app.kubernetes.io/component: {{ .component }}
{{- end -}}

{{- define "saveaahar.fullname" -}}
{{- if eq .Release.Name "saveaahar" -}}saveaahar{{- else -}}{{ printf "%s-saveaahar" .Release.Name | trunc 50 | trimSuffix "-" }}{{- end -}}
{{- end -}}

{{- define "saveaahar.image" -}}
{{ .root.Values.image.registry }}/saveaahar-{{ .name }}:{{ .root.Values.image.tag }}
{{- end -}}

{{- define "saveaahar.securityContext" -}}
allowPrivilegeEscalation: false
readOnlyRootFilesystem: true
runAsNonRoot: true
capabilities:
  drop: ["ALL"]
seccompProfile:
  type: RuntimeDefault
{{- end -}}

{{- define "saveaahar.pullSecrets" -}}
{{- with .Values.image.pullSecrets }}
imagePullSecrets:
{{- range . }}
  - name: {{ . }}
{{- end }}
{{- end }}
{{- end -}}

{{/* Environment shared by the API, worker and migration Job. */}}
{{- define "saveaahar.env" -}}
- name: NODE_ENV
  value: production
- name: APP_VERSION
  value: {{ .Values.image.tag | quote }}
- name: LOG_LEVEL
  value: {{ .Values.config.logLevel | quote }}
{{- if .Values.postgres.enabled }}
- name: DB_PASSWORD
  valueFrom:
    secretKeyRef: { name: {{ .Values.secrets.existingSecret }}, key: db-password }
- name: DATABASE_URL
  value: "postgres://saveaahar:$(DB_PASSWORD)@{{ include "saveaahar.fullname" . }}-postgres:5432/saveaahar"
{{- else }}
- name: DATABASE_URL
  valueFrom:
    secretKeyRef: { name: {{ required "postgres.externalSecret is required when postgres.enabled is false" .Values.postgres.externalSecret }}, key: database-url }
{{- end }}
- name: JWT_SECRET
  valueFrom:
    secretKeyRef: { name: {{ .Values.secrets.existingSecret }}, key: jwt-secret }
- name: APP_BASE_URL
  value: {{ .Values.config.appBaseUrl | quote }}
- name: CLAIM_TIMEOUT_MINUTES
  value: {{ .Values.config.claimTimeoutMinutes | quote }}
- name: STORAGE_DRIVER
  value: {{ .Values.storage.driver | quote }}
{{- if eq .Values.storage.driver "s3" }}
- name: S3_ENDPOINT
  value: {{ .Values.storage.s3.endpoint | quote }}
- name: S3_REGION
  value: {{ .Values.storage.s3.region | quote }}
- name: S3_BUCKET
  value: {{ required "storage.s3.bucket is required for the s3 driver" .Values.storage.s3.bucket | quote }}
- name: S3_PUBLIC_URL
  value: {{ .Values.storage.s3.publicUrl | quote }}
- name: S3_ACCESS_KEY_ID
  valueFrom:
    secretKeyRef: { name: {{ required "storage.s3.existingSecret is required for the s3 driver" .Values.storage.s3.existingSecret }}, key: access-key-id }
- name: S3_SECRET_ACCESS_KEY
  valueFrom:
    secretKeyRef: { name: {{ .Values.storage.s3.existingSecret }}, key: secret-access-key }
{{- end }}
{{- end -}}

{{/* Mail settings. The API sends sign-up and password-reset codes; the worker sends email notifications
     only when config.emailNotifications is true, so a small free mail plan isn't used up by alerts. */}}
{{- define "saveaahar.mailEnv" -}}
- name: SMTP_FROM
  value: {{ .Values.config.smtpFrom | quote }}
{{- with .Values.secrets.notificationsSecret }}
{{- range $env, $key := dict "SMTP_URL" "smtp-url" "SMTP_HOST" "smtp-host" "SMTP_PORT" "smtp-port" "SMTP_USER" "smtp-user" "SMTP_PASSWORD" "smtp-password" "SMTP_SENDER" "smtp-from" }}
- name: {{ $env }}
  valueFrom:
    secretKeyRef: { name: {{ $.Values.secrets.notificationsSecret }}, key: {{ $key }}, optional: true }
{{- end }}
{{- end }}
{{- end -}}

{{- define "saveaahar.notifyEnv" -}}
{{- if .Values.config.emailNotifications }}
{{ include "saveaahar.mailEnv" . }}
{{- end }}
{{- with .Values.secrets.notificationsSecret }}
{{- range $env, $key := dict "TELEGRAM_BOT_TOKEN" "telegram-bot-token" "VAPID_PUBLIC_KEY" "vapid-public-key" "VAPID_PRIVATE_KEY" "vapid-private-key" }}
- name: {{ $env }}
  valueFrom:
    secretKeyRef: { name: {{ $.Values.secrets.notificationsSecret }}, key: {{ $key }}, optional: true }
{{- end }}
{{- end }}
{{- end -}}
