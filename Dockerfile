# ---- Build stage ----
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY OnlineCourses.slnx ./
COPY src/OnlineCourses.Domain/OnlineCourses.Domain.csproj src/OnlineCourses.Domain/
COPY src/OnlineCourses.Application/OnlineCourses.Application.csproj src/OnlineCourses.Application/
COPY src/OnlineCourses.Infrastructure/OnlineCourses.Infrastructure.csproj src/OnlineCourses.Infrastructure/
COPY src/OnlineCourses.Api/OnlineCourses.Api.csproj src/OnlineCourses.Api/
RUN dotnet restore src/OnlineCourses.Api/OnlineCourses.Api.csproj

COPY src/ src/
RUN dotnet publish src/OnlineCourses.Api/OnlineCourses.Api.csproj -c Release -o /app/publish --no-restore

# ---- Runtime stage ----
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish ./

ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "OnlineCourses.Api.dll"]
