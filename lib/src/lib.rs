mod controller;
mod double;
mod dynamics;
mod filters;
mod network;
mod power;
mod preamp;
mod processor;
mod triode;

pub use controller::PluginController;
pub use processor::PluginProcessor;
soundor::export!(PluginProcessor, PluginController);
