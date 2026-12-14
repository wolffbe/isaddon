// Logs which banner a user clicked.
var appRouter = function (app, db) {
  app.get("/click", function (req, res) {
    var uuid = req.query.uuid;
    var picture = req.query.url;
    if (!uuid || !picture) {
      res.status(400).end();
      return;
    }

    // Store the banner's path (e.g. isa/ID/1_square_1.png), not the host it
    // was served from, so clicks can be matched to the banner table.
    var path = String(picture).replace(/^[a-z]+:\/\/[^/]+\//i, "");
    var sql_click_pic = "INSERT INTO clickedpicture (user_id, picture_path, timestamp) VALUES (?, ?, CURRENT_TIMESTAMP)";
    db.query(sql_click_pic, [uuid, path], function (err) {
      if (err) {
        console.error(err);
        res.status(500).end();
        return;
      }
      res.status(204).end();
    });
  });
};

module.exports = appRouter;
