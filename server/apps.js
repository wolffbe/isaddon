var express = require("express");
var routes = require("./routes/routes.js");
var sql = require("./routes/sql");
var click = require("./routes/click");
var db = require("./db");

var app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));
routes(app, db);
sql(app, db);
click(app, db);

var port = Number(process.env.PORT || 8080);
var server = app.listen(port, function () {
    console.log("app running on port", server.address().port);
});
