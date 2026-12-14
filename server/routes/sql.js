// Picks a banner for an ad slot of the given width and height.
// The scenario is chosen so that each user sees all seven scenarios about
// equally often; within the scenario a banner of the matching size is
// picked at random.

function random_item(items) {
  return items[Math.floor(Math.random() * items.length)];
}

// Sorts the free space on the page into one of the four ad sizes
// (skyscraper 120x600, square 200x200, billboard 970x250, leaderboard 468x60).
var get_picture_size = function (width, height) {
  width = Number(width);
  height = Number(height);

  if (height > 2 * width) {
    return [120, 600];
  } else if (height <= 2 * width && width <= 2 * height) {
    return [200, 200];
  } else if (height > 190) {
    return [970, 250];
  } else {
    return [468, 60];
  }
};

var appRouter = function (app, db) {

  app.get("/sql", function (req, res) {
    var user_id = req.query.uuid;
    var width = Number(req.query.width);
    var height = Number(req.query.height);
    if (!user_id || !(width > 0) || !(height > 0)) {
      res.status(400).end();
      return;
    }

    var fail = function (err) {
      console.error(err);
      res.status(500).end();
    };

    var random_szenar = function (callback) {
      db.query("SELECT ID FROM szenar;", function (err, result_szenar_id) {
        if (err) return fail(err);
        callback(random_item(result_szenar_id).ID);
      });
    };

    var get_szenar_id = function (callback) {
      // count how often each scenario was shown to this user
      var sql_szenar_amount = "SELECT szenar_id, COUNT(szenar_id) AS usage_szenar FROM shownSzenar WHERE user_id=? GROUP BY szenar_id;";
      db.query(sql_szenar_amount, [user_id], function (err, result_szenar_amount) {
        if (err) return fail(err);

        // until every scenario was shown once, pick any scenario
        if (result_szenar_amount.length < 7) {
          random_szenar(callback);
          return;
        }

        // afterwards pick one of the least shown scenarios
        var min = Math.min.apply(null, result_szenar_amount.map(function (r) {
          return r.usage_szenar;
        }));
        var min_usage_szenar = result_szenar_amount.filter(function (r) {
          return r.usage_szenar == min;
        }).map(function (r) {
          return r.szenar_id;
        });
        callback(random_item(min_usage_szenar));
      });
    };

    var insert_used_szenar = function (szenar) {
      var sql_used_szenar = "INSERT INTO shownSzenar (user_id, szenar_id, timestamp) VALUES (?, ?, CURRENT_TIMESTAMP);";
      db.query(sql_used_szenar, [user_id, szenar], function (err) {
        if (err) console.error(err);
      });
    };

    var get_banner = function (szenar) {
      var size = get_picture_size(width, height);
      var sql_banner = "SELECT adsize.width, adsize.height, banner.path, content.link FROM banner JOIN adsize ON banner.adsize_id = adsize.ID JOIN content ON banner.content_id = content.id WHERE adsize.width=? AND adsize.height=? AND banner.szenar_id=?;";
      db.query(sql_banner, [size[0], size[1], szenar], function (err, result) {
        if (err) return fail(err);
        if (result.length === 0) {
          res.status(204).end();
          return;
        }
        var banner_info = random_item(result);
        // Paths are stored relative to public/, the URL is built from the
        // address the add-on used to reach this server.
        banner_info.path = req.protocol + "://" + req.get("host") + "/" + banner_info.path;
        insert_used_szenar(szenar);
        res.status(200).send(banner_info);
      });
    };

    // The 2018 version called get_szenar_id twice, once for logging and once
    // for the banner, so the logged scenario was often not the one shown.
    get_szenar_id(get_banner);
  });
};

module.exports = appRouter;
