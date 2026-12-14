var appRouter = function (app, db) {

  app.get("/api", function (req, res) {
    res.status(200).send("Welcome to our restful API");
  });

};

module.exports = appRouter;
