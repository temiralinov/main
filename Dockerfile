FROM nginx:1.27-alpine

WORKDIR /usr/share/nginx/html

COPY index.html ./
COPY style.css ./
COPY app.js ./
COPY atlas.png ./
COPY favicon.ico ./

EXPOSE 80
