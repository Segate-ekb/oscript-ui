# Примеры и витрина кита в браузере. Контекст сборки — корень кита, поэтому запускать
# удобнее через compose:
#
#   docker compose up --build        →  http://localhost:3210

# Готовый образ OneScript собран только под amd64, а на Apple Silicon .NET под
# эмуляцией падает. Сам OneScript — управляемый код, поэтому его файлы переносятся
# на рантайм .NET, родной для машины.
ARG ONESCRIPT_VERSION=2.2.1
FROM --platform=linux/amd64 evilbeaver/onescript:${ONESCRIPT_VERSION} AS onescript

FROM mcr.microsoft.com/dotnet/aspnet:8.0
COPY --from=onescript /var/oscript /var/oscript

# Порт задаёт сервер примеров, а не переменная ASP.NET, унаследованная от базы.
ENV PATH="${PATH}:/var/oscript/bin" \
    LANG=ru_RU.UTF-8 \
    ASPNETCORE_HTTP_PORTS= \
    TZ=UTC

WORKDIR /app
COPY lib.config ./
COPY src ./src
COPY документация ./документация
COPY tools ./tools
# Витрина компонентов собирается один раз, при сборке образа.
RUN oscript tools/витрина.os
COPY примеры ./примеры

EXPOSE 3210
ENTRYPOINT ["oscript", "/app/примеры/сервер.os"]
